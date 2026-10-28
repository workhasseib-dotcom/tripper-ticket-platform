# apps/landing: Tripper Ticket Cloud public landing page

A dependency-free static site (HTML, CSS, a little JavaScript) kept separate from the platform runtime. It does
not touch tenancy, IAM, authentication or any database.

Status: **built and tested, not deployed.** See `DEPLOY.md` for the Hostinger steps and the rollback.

## Honest limits

| Area | State |
|---|---|
| Brand | The official logo SVGs and `brand/tokens.json` are not in the repository (`phase0/brand/README.md`, G0, OD-12). The page uses a **plain text wordmark**, **temporary tokens** in `src/assets/css/tokens.css`, a **plain placeholder favicon** and a text-only social card. Swap `tokens.css` and the icon files when the approved assets are imported. |
| Content | Everything describing the product is marked in development or planned. Product screens are labelled concepts with sample content. |
| Early access | `site.config.json` ships in mode `pending`: no form, no data collection. Mode `form` needs a monitored mailbox, the controller identity and a privacy review, and refuses to build without the controller details. |
| Hosting | The `.htaccess` is tested on Apache 2.4 only. The real host (possibly LiteSpeed) is unverified. |
| Live verification | Nothing has been verified against `tripperticket.com`. Network access from the build environment to that domain is denied. |

## Commands

```
pnpm --filter @tripper-ticket/landing build   # dist/ + release/ (zip, SHA256SUMS, BUILD-INFO.json)
pnpm --filter @tripper-ticket/landing test    # build tests
node tools/verify-live.mjs --base https://tripperticket.com      # Node
powershell -File tools/verify-live.ps1                            # Windows PowerShell 5.1
```

The build is deterministic: the same sources give the same zip hash.

## Layout

```
src/            page sources (index, privacy/, 404), assets/ (css, js, fonts, img), .htaccess, robots.txt
src/api/        early-access.php, shipped only in form mode
server/         sample of the server-side configuration (kept outside the web root on the server)
tools/          build.mjs, verify-live.mjs, verify-live.ps1, make-favicon.mjs, og-card.html (source of the social card)
test/           build tests
```

## Checks performed before release (2026-10-22 to 2026-10-24)

- 6 build tests: SEO tags, internal links, anchors, no inline styles or scripts, no third-party loads, labels,
  deterministic output, both modes, refusal of form mode without a controller.
- Chromium at 1440, 820, 390 and 320 px: no console errors, no horizontal overflow, fonts loaded.
- axe-core (WCAG 2.0 A and AA, 2.1 A and AA, 2.2 AA, best practice): 0 violations on the home page, the privacy
  page and the 404 page, on desktop and phone; also in form mode.
- Keyboard: skip link first, visible focus everywhere, menu opens and closes with the keyboard.
- No-JavaScript and reduced-motion: all content visible.
- Form handler (form mode only): 32 request checks against PHP 8.4, plus form behaviour in the browser.
- `.htaccess` on Apache 2.4: redirects, 404, headers, gzip, caching and file blocking.

## Later languages

The CSS uses logical properties and the pages carry `lang` and `dir`, so an Arabic (right-to-left) build needs
translated content and a `dir="rtl"` page, not a redesign. No translation has been written or approved.
