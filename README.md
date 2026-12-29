# otunfikayo.com

Personal site for **Fikayo Otun**. Static HTML/CSS/JS, ready for GitHub Pages.

## Preview locally

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Tests

Browser tests for the analytics and consent setup live in `tests/`. They
intercept all Google requests, so no real analytics hits are sent.

```bash
npm install
npx playwright install chromium
npm test
```

## GitHub Pages setup

1. Repo **Settings → Pages**.
2. Source: **Deploy from a branch**.
3. Branch: `main` (or your default), folder: **/ (root)**.
4. Save. Project site URL:

   `https://ofotun.github.io/otunfikayo.com/`

5. For a custom domain (`otunfikayo.com`), add a `CNAME` file at the repo root with that hostname, set the custom domain in Pages settings, and point DNS at GitHub Pages. Enable **Enforce HTTPS** once the certificate provisions.

`.nojekyll` is present so GitHub Pages serves files as-is (no Jekyll processing).

## Structure

| Path | Purpose |
|------|---------|
| `index.html` | Home (`/`) |
| `offerings/index.html` | Architecture / AI / Advisory (`/offerings/`) |
| `coaching/index.html` | Career coaching (`/coaching/`) |
| `author/index.html` | MbDD book presence (`/author/`) |
| `assets/covers/` | MbDD and companion field guide covers (WebP) |
| `about/index.html` | About (`/about/`) |
| `writing/index.html` | Writing stub (`/writing/`) |
| `contact/index.html` | Contact (`/contact/`, Linktree + LinkedIn) |
| `*.html` (root, old names) | Redirect stubs to the clean URLs (`noindex`) |
| `sitemap.xml` / `robots.txt` | Sitemap of clean URLs and crawler rules |
| `css/styles.css` | Site styles |
| `js/main.js` | Nav + reveal motion |
| `favicon.ico` / `favicon-*.png` / `apple-touch-icon.png` | Brand mark favicons |
| `assets/of-mark.png` | Source OF monogram |

No build step required.

## Links

- Linktree: https://linktr.ee/ofotun
- LinkedIn: https://linkedin.com/in/ofotun

## MbDD download labels

Private download labels are set in `js/site-config.js`:

- `MBDD_BOOK_PREVIEW_LABEL` (currently `MbDD Book Preview v1.3`)
- `MBDD_STARTER_BUNDLE_LABEL` (currently `MbDD Starter Download Bundle v1.6`)

Update those constants when TechAuthor ships new files, and keep the matching
fallback text inside `[data-mbdd-book-preview-label]` and
`[data-mbdd-starter-bundle-label]` spans in the HTML.

## MbDD Order now link

Store purchase links are not hard-coded in the HTML. Set them in one place:

- `MBDD_ORDER_URL` in `js/site-config.js`

Leave it as an empty string (`""`) while no store URL is ready. Every
`[data-mbdd-order]` "Order now" control stays visible but disabled and does
nothing. When you add a real URL (for example an Amazon or publisher store
page), those controls become active links that open the store in a new tab.
Do not invent placeholder store URLs.

## Contact emails

- **MbDD** (book, consulting, workshops): `mbdd@bisonel.com`
  - Set in `js/site-config.js` as `MBDD_ENQUIRY_EMAIL`
  - Applied only to elements marked `[data-mbdd-enquiry-email]`
  - Keep matching `mailto:` fallbacks in the HTML for no-JS readers
- **General advisory, speaking, coaching, privacy and terms:** `hello@bisonel.com`
  - Hard-coded in those pages; not driven by `MBDD_ENQUIRY_EMAIL`

Changing `MBDD_ENQUIRY_EMAIL` must not alter unrelated `hello@bisonel.com`
contacts.
