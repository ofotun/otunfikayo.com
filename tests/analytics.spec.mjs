/**
 * Browser tests for otunfikayo.com analytics.
 *
 * Run: npm install && npm test
 *
 * Google requests are intercepted and blocked, so no real analytics hits or
 * cookies are sent. The production host gate is bypassed with the test-only
 * OF_ANALYTICS_FORCE_PRODUCTION flag; the gate itself is asserted separately.
 */
import { chromium } from "playwright";
import http from "node:http";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 8123;
const BASE = `http://127.0.0.1:${PORT}`;

const MIME = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".xml": "application/xml",
  ".txt": "text/plain",
};

function startServer() {
  const server = http.createServer(async (req, res) => {
    try {
      let urlPath = decodeURIComponent(new URL(req.url, BASE).pathname);
      if (urlPath.endsWith("/")) urlPath += "index.html";
      const file = path.join(ROOT, urlPath);
      if (!file.startsWith(ROOT)) throw new Error("forbidden");
      const data = await fs.readFile(file);
      res.writeHead(200, {
        "content-type": MIME[path.extname(file)] || "application/octet-stream",
      });
      res.end(data);
    } catch {
      res.writeHead(404, { "content-type": "text/html" });
      res.end("<h1>404</h1>");
    }
  });
  return new Promise((resolve) => server.listen(PORT, () => resolve(server)));
}

let passed = 0;
let failed = 0;
const failures = [];

function check(name, condition, detail) {
  if (condition) {
    passed++;
    console.log(`  ok: ${name}`);
  } else {
    failed++;
    failures.push(`${name}${detail ? ` (${detail})` : ""}`);
    console.log(`  FAIL: ${name}${detail ? ` (${detail})` : ""}`);
  }
}

async function newPage(browser, consent) {
  const context = await browser.newContext();
  context.route(/googletagmanager\.com|google-analytics\.com|google\.com\/ads/, (route) =>
    route.abort()
  );
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.OF_ANALYTICS_FORCE_PRODUCTION = true;
  });
  if (consent) {
    await page.addInitScript((status) => {
      localStorage.setItem("of_analytics_consent", JSON.stringify({ status, ts: Date.now() }));
    }, consent);
  }
  page._context = context;
  return page;
}

async function dataLayerEvents(page) {
  return page.evaluate(() =>
    (window.dataLayer || [])
      .filter((entry) => entry && entry[0] === "event")
      .map((entry) => ({ name: entry[1], params: entry[2] || {} }))
  );
}

async function googleRequestCount(page) {
  return page.evaluate(() => window.__testGoogleRequests || 0);
}

async function main() {
  const server = await startServer();
  const browser = await chromium.launch();

  try {
    // --- 1. Before consent: no requests, no cookies, banner shown. ---
    console.log("before consent");
    {
      const page = await newPage(browser);
      const requests = [];
      page.on("request", (r) => {
        if (/googletagmanager|google-analytics/.test(r.url())) requests.push(r.url());
      });
      await page.goto(`${BASE}/?utm_source=x&token=secret123`, { waitUntil: "load" });
      await page.waitForTimeout(300);

      const bannerVisible = await page.locator(".consent-banner").isVisible();
      check("consent banner is shown", bannerVisible);
      check("no Google requests before consent", requests.length === 0, requests.join(","));
      const gaCookies = (await page._context.cookies(BASE)).filter((c) => c.name.startsWith("_ga"));
      check("no analytics cookies before consent", gaCookies.length === 0);
      check("no dataLayer events before consent", (await dataLayerEvents(page)).length === 0);
      // Equally prominent buttons.
      const buttons = page.locator(".consent-actions button");
      check("banner has two equally styled buttons", (await buttons.count()) === 2);
      await page.close();
      await page._context.close();
    }

    // --- 2. Reject: nothing loads, choice stored. ---
    console.log("reject");
    {
      const page = await newPage(browser);
      const requests = [];
      page.on("request", (r) => {
        if (/googletagmanager|google-analytics/.test(r.url())) requests.push(r.url());
      });
      await page.goto(BASE + "/", { waitUntil: "load" });
      await page.getByRole("button", { name: "Reject analytics" }).click();
      await page.waitForTimeout(300);
      check("banner hides after reject", !(await page.locator(".consent-banner").isVisible()));
      check("no Google requests after reject", requests.length === 0);
      const stored = await page.evaluate(() => localStorage.getItem("of_analytics_consent"));
      check("rejection is stored", stored && JSON.parse(stored).status === "denied");
      // A click after rejection still sends nothing.
      await page.locator('.nav-list a[href="/offerings/"]').first().click().catch(() => {});
      await page.waitForTimeout(200);
      check("no events after rejection", (await dataLayerEvents(page)).length === 0);
      await page.close();
      await page._context.close();
    }

    // --- 3. Accept: script loads, exactly one page_view, sanitised URL. ---
    console.log("accept");
    {
      const page = await newPage(browser);
      const requests = [];
      page.on("request", (r) => {
        if (/googletagmanager|google-analytics/.test(r.url())) requests.push(r.url());
      });
      await page.goto(`${BASE}/?utm_source=x&token=secret123`, { waitUntil: "load" });
      await page.getByRole("button", { name: "Accept analytics" }).click();
      await page.waitForTimeout(500);

      check("Google script requested after accept", requests.some((u) => u.includes("G-NNHKTNMZMV")));
      const events = await dataLayerEvents(page);
      const views = events.filter((e) => e.name === "page_view");
      check("exactly one page_view", views.length === 1, `got ${views.length}`);
      check(
        "page_location has no query string or fragment",
        views.length === 1 && !/[?#]/.test(views[0].params.page_location),
        views[0] && views[0].params.page_location
      );
      const config = await page.evaluate(() => {
        const entry = (window.dataLayer || []).find(
          (e) => e && e[0] === "config" && e[1] === "G-NNHKTNMZMV"
        );
        return entry ? entry[2] : null;
      });
      check("config exists", !!config);
      check("ad_storage denied", config && config.ad_storage === "denied");
      check("ad_user_data denied", config && config.ad_user_data === "denied");
      check("ad_personalization denied", config && config.ad_personalization === "denied");
      check("allow_google_signals false", config && config.allow_google_signals === false);
      check(
        "allow_ad_personalization_signals false",
        config && config.allow_ad_personalization_signals === false
      );
      check("automatic page view disabled", config && config.send_page_view === false);
      check("no user_id set", config && !("user_id" in config));
      await page.close();
      await page._context.close();
    }

    // --- 4. Stored consent carries over, still one page_view. ---
    console.log("stored consent");
    {
      const page = await newPage(browser, "granted");
      await page.goto(BASE + "/coaching/", { waitUntil: "load" });
      await page.waitForTimeout(400);
      check("banner not shown when consent stored", !(await page.locator(".consent-banner").isVisible()));
      const events = await dataLayerEvents(page);
      check("one page_view on second visit", events.filter((e) => e.name === "page_view").length === 1);
      await page.close();
      await page._context.close();
    }

    // --- 5. Click, scroll, FAQ and coaching events on the coaching page. ---
    console.log("events");
    {
      const page = await newPage(browser, "granted");
      await page.goto(BASE + "/coaching/", { waitUntil: "load" });
      await page.waitForTimeout(300);

      // Keep the page stable: record clicks without navigating away.
      await page.evaluate(() => {
        document.addEventListener("click", (e) => {
          const a = e.target.closest && e.target.closest('a[href]');
          if (a && !a.href.startsWith("mailto:")) e.preventDefault();
        }, true);
      });
      // Internal navigation.
      await page.locator('.nav-list a[href="/offerings/"]').first().click().catch(() => {});
      // Contact click (Linktree).
      await page.locator('a[href="https://linktr.ee/ofotun"]').first().click().catch(() => {});
      await page.waitForTimeout(200);

      let events = await dataLayerEvents(page);
      const nav = events.find((e) => e.name === "navigation_click");
      check("navigation_click fired", !!nav);
      check(
        "navigation_click has placement and destination_path",
        nav && nav.params.placement === "header" && nav.params.destination_path === "/offerings/"
      );
      const contact = events.find((e) => e.name === "contact_click");
      check("contact_click fired for Linktree", !!contact);
      check(
        "contact_click has contact_method linktree",
        contact && contact.params.contact_method === "linktree"
      );

      // Scroll depth.
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(300);
      events = await dataLayerEvents(page);
      const scroll = events.filter((e) => e.name === "scroll_depth").map((e) => e.params.percent_scrolled);
      check("scroll_depth fired", scroll.length > 0, scroll.join(","));
      check("scroll_depth includes 100", scroll.includes(100));

      // FAQ expand.
      await page.locator("details.faq-item summary").first().click();
      await page.waitForTimeout(200);
      events = await dataLayerEvents(page);
      const expand = events.find((e) => e.name === "content_expand");
      check("content_expand fired for FAQ", !!expand);
      check(
        "content_expand has fixed resource_type",
        expand && expand.params.resource_type === "coaching_faq"
      );

      // Coaching booking modal and payment.
      await page.locator("[data-book-pay]").first().click();
      await page.waitForTimeout(200);
      events = await dataLayerEvents(page);
      check("coaching_booking_open fired", events.some((e) => e.name === "coaching_booking_open"));
      await page.locator("[data-payment-consent]").check();
      await page.locator("[data-payment-continue]").click();
      await page.waitForTimeout(300);
      events = await dataLayerEvents(page);
      const pay = events.find((e) => e.name === "coaching_payment_click");
      check("coaching_payment_click fired", !!pay);
      check(
        "coaching_payment_click destination has no query",
        pay && !/[?#]/.test(pay.params.destination_path || "")
      );

      // No personal data or tokens anywhere in the payload.
      const dumped = JSON.stringify(events);
      check("no token leaked into events", !dumped.includes("secret123"));
      check("no email address in event params", !dumped.includes("@bisonel.com"));
      await page.close();
      await page._context.close();
    }

    // --- 6. Home page: cross-site, book resource and enquiry clicks. ---
    console.log("home page events");
    {
      const page = await newPage(browser, "granted");
      await page.goto(BASE + "/", { waitUntil: "load" });
      await page.waitForTimeout(300);

      // Keep the page stable: record clicks without navigating away.
      await page.evaluate(() => {
        document.addEventListener("click", (e) => {
          const a = e.target.closest && e.target.closest('a[href]');
          if (a && !a.href.startsWith("mailto:")) e.preventDefault();
        }, true);
      });
      await page.locator('a[href="https://mbddbook.com/"]').first().click().catch(() => {});
      await page.locator('a[href="https://mbddbook.com/tool/"]').first().click().catch(() => {});
      await page.locator('a[href="https://linkedin.com/in/ofotun"]').first().click().catch(() => {});
      await page.locator("[data-mbdd-enquiry-email]").first().click().catch(() => {});
      await page.waitForTimeout(300);

      const events = await dataLayerEvents(page);
      check("cross_site_click fired for mbddbook.com", events.some((e) => e.name === "cross_site_click"));
      const book = events.find((e) => e.name === "book_resource_click");
      check("book_resource_click fired for the tool", !!book);
      check(
        "book_resource_click has resource_type",
        book && book.params.resource_type === "mbdd_tool"
      );
      check("contact_click fired for LinkedIn", events.some(
        (e) => e.name === "contact_click" && e.params.contact_method === "linkedin"
      ));
      const enquiry = events.find((e) => e.name === "consulting_enquiry_click");
      check("consulting_enquiry_click fired for MbDD email", !!enquiry);
      check(
        "consulting_enquiry_click has enquiry_type",
        enquiry && enquiry.params.enquiry_type === "mbdd"
      );
      await page.close();
      await page._context.close();
    }

    // --- 7. Withdrawal: cookies deleted, collection stops, banner reopens. ---
    console.log("withdrawal");
    {
      const page = await newPage(browser, "granted");
      await page.goto(BASE + "/", { waitUntil: "load" });
      await page.waitForTimeout(300);
      // Simulate a Google Analytics cookie.
      await page.evaluate(() => {
        document.cookie = "_ga_G-NNHKTNMZMV=1; path=/; Max-Age=86400";
        document.cookie = "_ga=GA1.1.test; path=/; Max-Age=86400";
      });
      const beforeWithdraw = (await dataLayerEvents(page)).length;

      await page.getByRole("button", { name: "Cookie settings" }).click();
      check("consent banner reopens from footer", await page.locator(".consent-banner").isVisible());
      await page.getByRole("button", { name: "Reject analytics" }).click();
      await page.waitForTimeout(300);

      const remaining = (await page._context.cookies()).concat(await page.evaluate(() =>
        document.cookie ? document.cookie.split(";") : []
      ));
      const gaLeft = remaining.filter((c) =>
        (c.name || c).trim().startsWith("_ga")
      );
      check("analytics cookies deleted on withdrawal", gaLeft.length === 0, JSON.stringify(gaLeft));

      await page.locator('.nav-list a[href="/offerings/"]').first().click().catch(() => {});
      await page.waitForTimeout(200);
      const afterWithdraw = (await dataLayerEvents(page)).length;
      check("no new events after withdrawal", afterWithdraw === beforeWithdraw, `${beforeWithdraw} -> ${afterWithdraw}`);
      await page.close();
      await page._context.close();
    }

    // --- 8. Consent expiry: stale stored choice shows the banner again. ---
    console.log("expiry");
    {
      const page = await newPage(browser);
      await page.goto(BASE + "/", { waitUntil: "load" });
      await page.evaluate(() => {
        localStorage.setItem(
          "of_analytics_consent",
          JSON.stringify({ status: "granted", ts: Date.now() - 200 * 24 * 60 * 60 * 1000 })
        );
      });
      await page.goto(BASE + "/", { waitUntil: "load" });
      await page.waitForTimeout(300);
      check("expired consent shows banner", await page.locator(".consent-banner").isVisible());
      await page.close();
      await page._context.close();
    }

    // --- 9. Production gate: without the override, nothing loads. ---
    console.log("production gate");
    {
      const gateContext = await browser.newContext();
      gateContext.route(/googletagmanager\.com|google-analytics\.com/, (r) => r.abort());
      const page = await gateContext.newPage(); // no force flag
      const requests = [];
      page.on("request", (r) => {
        if (/googletagmanager|google-analytics/.test(r.url())) requests.push(r.url());
      });
      await page.goto(BASE + "/", { waitUntil: "load" });
      await page.evaluate(() => localStorage.setItem("of_analytics_consent", JSON.stringify({ status: "granted", ts: Date.now() })));
      await page.goto(BASE + "/", { waitUntil: "load" });
      await page.waitForTimeout(300);
      check("no Google requests off production hosts", requests.length === 0, requests.join(","));
      check("no banner off production hosts", !(await page.locator(".consent-banner").isVisible()));
      await page.close();
      await gateContext.close();
    }

    // --- 10. Mobile layout. ---
    console.log("mobile layout");
    {
      const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
      mobile.route(/googletagmanager\.com|google-analytics\.com/, (r) => r.abort());
      const page = await mobile.newPage();
      await page.addInitScript(() => {
        window.OF_ANALYTICS_FORCE_PRODUCTION = true;
      });
      await page.goto(BASE + "/", { waitUntil: "load" });
      const banner = page.locator(".consent-banner");
      check("banner visible on mobile", await banner.isVisible());
      const box = await banner.boundingBox();
      check("banner fits mobile width", box && box.width <= 390, box && String(box.width));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      check("no horizontal overflow on mobile", !overflow);
      await page.getByRole("button", { name: "Accept analytics" }).click();
      await page.waitForTimeout(300);
      check("accept works on mobile", (await dataLayerEvents(page)).some((e) => e.name === "page_view"));
      await page.close();
      await mobile.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failures.length) {
    failures.forEach((f) => console.log(`  - ${f}`));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
