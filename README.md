# Starli static website

Static GitHub Pages website for Starli and Starli labs, MB.

## Structure

- `index.html` — English personal portfolio landing page.
- `lt/index.html` — Lithuanian personal portfolio landing page.
- `labs/index.html`, `lt/labs/index.html` — compatibility redirects to the bilingual landing pages; associated pages, styles and assets live under `labs/` and `lt/labs/`.
- `blog/index.html`, `lt/blog/index.html` — bilingual blog indexes, currently featuring Digital Downloads.
- `blog/digital-product-delivery.html`, `lt/blog/digital-product-delivery.html` — Digital Downloads article.
- `blog/reflect-after-difficult-conversation.html` — English pillar article.
- `blog/relationship-journal-prompts.html` — English prompt article.
- `lt/blog/index.html` — Lithuanian blog index.
- `lt/blog/refleksija-po-sunkaus-pokalbio.html` — Lithuanian article.
- `lt/blog/santykiu-dienorascio-klausimai.html` — Lithuanian prompt article.
- `privacy.html`, `terms.html`, `contact.html` — company legal and contact pages.
- `digital-downloads.html`, `digital-downloads-privacy.html`, `digital-downloads-terms.html` — preserved Digital Downloads pages.
- `starli.html` — compatibility redirect to the Starli Mind product page.
- `app-store.html` — centralized App Store redirect and fallback link.
- `404.html` — GitHub Pages error page.
- `style.css` — shared visual system and layout CSS.
- `sitemap.xml`, `robots.txt`, `CNAME`, `.nojekyll` — GitHub Pages and SEO support files.

## Preview locally

From this directory:

```bash
python3 -m http.server 8000
```

Then open `http://127.0.0.1:8000/`.

## App Store URL

Visible Starli App Store CTA buttons link directly to the official Apple listing. `app-store.html` remains as a noindex compatibility redirect and fallback page.

Verified listing at time of update:

```text
https://apps.apple.com/us/app/starli-mind/id6768002791
```

## Language versions

English pages live at the root or under `/blog/`.

Lithuanian pages live under `/lt/`.

Each major bilingual page should include:

- `lang` attribute;
- canonical URL;
- reciprocal `hreflang` links for `en`, `lt`, and `x-default`;
- natural localized copy, not a literal machine translation.

## Adding a blog article

1. Create the English article under `blog/`.
2. Create the Lithuanian counterpart under `lt/blog/`.
3. Add both to their blog index pages.
4. Add reciprocal `hreflang` tags.
5. Add both URLs to `sitemap.xml`.
6. Use a real publication date.

Avoid thin placeholder posts, invented research citations, fake testimonials, or medical claims.

## Deploying to GitHub Pages

1. Review changes locally.
2. Commit the static files.
3. Push to the GitHub Pages branch or repository configured for `starli.app`.
4. Confirm `CNAME` still contains `starli.app`.
5. Open `https://starli.app/`, `https://starli.app/lt/`, and `https://starli.app/sitemap.xml`.

## Pre-deployment checklist

- No page says the live app is "in development".
- No internal links point to `starli.html` except the compatibility page itself.
- App Store CTAs open the official Apple listing directly; `app-store.html` remains a noindex fallback redirect.
- `privacy.html`, `terms.html`, `contact.html`, and Digital Downloads URLs still work.
- No local development URLs, absolute local filesystem paths, `href="#"`, or placeholder URLs remain in production HTML.
- Metadata, canonical URLs, and `hreflang` tags match the public URL structure.
- All images have `alt` text or intentionally empty decorative `alt=""`.
- Mobile widths around 320, 375, 768, 1024, and 1440 px have no horizontal scroll.

## Digital Downloads article reading analytics

The two Digital Downloads article pages load `labs/dd-reading.mjs` (static ES
module), `labs/dd-reading-state.mjs` and `labs/dd-reading.css`. GA4 destination:
**Starli Labs / starli.app**, property `564396935`, stream `16346783023`,
measurement ID `G-9TMP6JLZYV`. Enhanced Measurement is disabled on this stream.
The Google tag loads only after an explicit analytics opt-in on an article.
Advertising consent stays denied; Google signals and advertising personalization
are disabled in the tag. No API secrets or build system are needed.

Reading reports count **consenting article loads**, not all visitors or verified
humans. Missing consent, blockers and the exclusions below reduce coverage.
Cloudflare Web Analytics remains an independent source of page-view totals.
Do not divide GA4 engagement counts by Cloudflare totals as though they used the
same population. These signals indicate engagement, not comprehension, app
installation or purchase.

| Event | Meaning |
| --- | --- |
| `dd_article_view` | Article measurement begins after consent |
| `dd_read_15s`, `dd_read_30s`, `dd_read_60s`, `dd_read_120s` | Active reading time reaches the named threshold |
| `dd_scroll_25`, `dd_scroll_50`, `dd_scroll_75`, `dd_scroll_90` | Maximum visible depth within article text reaches the named percentage |
| `dd_engaged_read` | At least 30 seconds of active reading AND 75% depth in the same article load |
| `dd_app_click` | First trusted click or middle click on the marked Wix App Market link per article load |
| `dd_read_summary` | Incremental active reading milliseconds, flushed every 15 seconds, on blur/hide/pagehide, and app intent |

Time accumulates only after a trusted interaction, while the article text is in
view, the document is visible and focused, and the last input was within 30
seconds. Large timer gaps are discarded. Article text is wrapped in
`[data-dd-reading]`; the CTA is outside that region. A viewport reaching 75% does
not prove every preceding paragraph was read. Milestones and app intent fire
once per consented article load; a back/forward-cache restoration preserves state.
The meter stores no cross-page reading identifier. GA4 itself uses consented
analytics cookies and normal technical/session information.

Custom event parameters include `article_id`, `article_language`,
`active_seconds` (cumulative snapshot) and `scroll_percent` (maximum depth).
`active_read_msec` is an incremental value on summaries only. Never sum
`active_seconds` snapshots to derive total reading time. GA4 has registered:

- Event dimension **DD article language** = `article_language`.
- Custom metric **DD active reading time** = `active_read_msec`, milliseconds.

In GA4's Events report, compare `dd_article_view` with `dd_read_30s`,
`dd_engaged_read`, `dd_scroll_90` and `dd_app_click`. Use the same date range and
article language. A Free-form exploration can use Event name / DD article
language as rows, Event count / Total users / DD active reading time as values,
and an Event name filter starting with `dd_`. Sum DD active reading time over
`dd_read_summary` and divide by consented article views for average active time
per measured article load. Standard reports/custom dimensions may take 24–48
hours to populate; Realtime can verify new events after deployment.

### Testing and owner exclusion

- `?analytics_debug=1` shows local diagnostic events and **never loads Google**.
  Non-production hostnames also automatically use this preview mode.
- `?analytics=off` persists an owner exclusion in this browser. Use this on both
  owner browsers before checking live articles. `?analytics=on` clears the
  exclusion; it does not grant consent.
- Global Privacy Control, Do Not Track and `navigator.webdriver` prevent the
  article tag from loading. This is a basic filter, not a bot-proof guarantee.
- Rejecting or withdrawing consent disables the loaded Google tag and removes
  `_ga` cookies. Withdrawal also propagates to other open tabs. Preferences are
  available in each article's footer. The interface does not block reading.
- Do not manually replay fake activity into production GA4 to test thresholds.
  The isolated tests cover timing, idle, hidden states, deduplication, consent,
  withdrawal, URL sanitization, exclusions and fail-closed configuration:
  `node --test tests/dd-reading.test.mjs`.

Before deployment review only this change's files and preserve all other local
work. Pre-change copies are in `preview/dd-analytics-2026-11-15/`. The project's
AGENTS.md prohibits pushing/publishing/deploying without an explicit override.
The owner authorized publication of these analytics changes on November 15, 2026.

### Wix product pages

Update plan limits, links, support addresses and EN/LT copy in
`labs/products.json`. After checking the active plans against Wix and the
app's entitlements, update the verification date and run
`node scripts/refresh-app-pages.mjs`. The output is committed as static HTML.
Before publishing, run
`node scripts/refresh-app-pages.mjs --check --plan-changes <published-ref>`
with the Git commit currently published to GitHub Pages. This checks generated
pages and reports added, changed and removed plans plus any changed Wix listing
links. For each listed app, review the linked Wix App Market gallery for
affected plan captions and use the generated EN/LT replies in support.

Generate current plan wording for support with
`node scripts/refresh-app-pages.mjs --support en` or `--support lt`.
The reply text and website pages use the same plan config.
