# otunfikayo.com

Personal site for **Fikayo Otun**. Static HTML/CSS/JS, ready for GitHub Pages.

## Preview locally

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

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

- `MBDD_BOOK_PREVIEW_LABEL` (currently `MbDD Book Preview v1.2`)
- `MBDD_STARTER_BUNDLE_LABEL` (currently `MbDD Starter Download Bundle v1.5`)

Update those constants when TechAuthor ships new files, and keep the matching
fallback text inside `[data-mbdd-book-preview-label]` and
`[data-mbdd-starter-bundle-label]` spans in the HTML.

## Temporary MbDD enquiry email

Until `mbdd@bisonel.com` can receive mail, every MbDD enquiry link on this site
uses `hello@bisonel.com` (including MbDD consulting and workshops).

### Switch back to `mbdd@bisonel.com` later

1. Confirm `mbdd@bisonel.com` receives and delivers mail.
2. In `index.html`, `author/index.html`, `about/index.html`, and
   `offerings/index.html`, replace MbDD enquiry `mailto:hello@bisonel.com` links
   (and visible `hello@bisonel.com` labels next to those MbDD enquiry lines) with
   `mbdd@bisonel.com`. Keep non-MbDD advisory and coaching links on
   `hello@bisonel.com`.
3. Optionally restore a separate MbDD enquiry CTA beside the general advisory
   CTA on `/offerings/`.
4. Commit, push, and deploy as usual.
5. Remove or shorten this section once the switch is live.
