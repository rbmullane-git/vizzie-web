/**
 * sync-legal.mjs — copy the legal pages from the app repo into the marketing site.
 *
 * The app repo (`vizzie/public/`) is the single source of truth for Terms,
 * Privacy and Data deletion. Both hosts serve the same three files at the same
 * relative paths, and every link inside them is relative, so the prose is copied
 * verbatim — no rewriting.
 *
 * This exists because the two copies drifted once: the marketing site's privacy
 * policy omitted a sentence about referrer collection that the app's included,
 * while both claimed the same "last updated" date. A privacy policy that
 * understates collection on one host is a real problem, so the fix is to stop
 * maintaining two copies by hand.
 *
 * It drifted a second time on 3 September 2026, in the opposite direction and
 * for a different reason. The website-analytics rollout (a) edited the *web*
 * copy of the privacy policy directly, adding a paragraph the app copy never
 * got, and (b) added `<script src="/analytics.js">` to all three web copies —
 * a tag that must NOT exist on the app host, where PostHog is initialised from
 * the app bundle and a second init would double-count every page view. So a
 * pure byte copy stopped being correct: running this script as it stood would
 * have silently deleted both the disclosure and the analytics tag from the
 * live marketing site.
 *
 * The rule now: **prose lives in the app repo, the web-only script tag is
 * injected here.** That keeps exactly one hand-maintained copy of the words
 * while letting the one intentional difference between the hosts be generated
 * rather than remembered. `--check` compares against the injected form, so CI
 * still catches real drift.
 *
 * Since the December 2026 redesign the web copies also wear the site's chrome,
 * injected the same way: the shared stylesheet (/css/site.css) and a small
 * override block placed after the page's own inline <style> so they win, the
 * shared header after <body>, and the shared footer plus the data-app link
 * resolver before </body>. The chrome comes from render-portal.mjs, where the
 * generated pages take it from too, so a change there shows up here as drift
 * on the next `--check`. The app copies keep their own look: the app host has
 * no /css/site.css. The override block maps the pages' inline colours and
 * sizes onto the site tokens and hides their own "VIZZIE beta" line, which the
 * shared header replaces. No prose is touched.
 *
 * Usage:
 *   node sync-legal.mjs          # copy, report what changed
 *   node sync-legal.mjs --check  # exit 1 if out of sync (for CI), copy nothing
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { styleBlock, headerBlock, footerBlock, appScript } from './render-portal.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const WEB = join(__dir, '..');
const APP_PUBLIC = process.env.VIZZIE_APP_PUBLIC || '/Users/rich/vizzie/public';

const PAGES = ['terms.html', 'privacy.html', 'data-deletion.html'];
const check = process.argv.includes('--check');

/**
 * The one intentional difference between the two hosts. The marketing site
 * loads PostHog from a shared `analytics.js`; the app initialises it from its
 * own bundle, so this tag belongs on www only. Injected as the last line of
 * `<head>`, which is where the rest of the site's pages carry it.
 */
const WEB_ONLY_HEAD = '    <script src="/analytics.js" defer></script>';

/**
 * The site's look, for www only. The pages' inline <style> sets its own hex
 * colours, a system font, a 760px centred column and an in-page "VIZZIE beta"
 * header; site.css (loaded after it) takes the base, and this block settles
 * the rest on the site tokens. Inline rules it doesn't name are harmless.
 */
const WEB_ONLY_STYLE = `    <style>
      /* Web-only, injected by tools/sync-legal.mjs: the legal pages on the site's tokens */
      :root { --page: var(--color-paper); --surface: var(--color-paper-2); --ink: var(--color-ink); --hair: var(--color-rule); --warn: var(--color-part); }
      header.nav { display: block; margin: 0; }
      .wordmark .beta { font-style: normal; }
      main { max-width: var(--container); margin-inline: auto; padding: var(--space-2xl) var(--gutter) var(--space-3xl); }
      main > * { max-width: 48rem; }
      main > header { display: none; }
      main h1 { margin: 0 0 var(--space-sm); font-size: var(--text-display-s); line-height: 1.04; max-width: 22ch; }
      main h2 { margin: var(--space-xl) 0 var(--space-xs); font-size: var(--text-xl); line-height: 1.2; letter-spacing: -0.01em; max-width: none; }
      main h2 .n { margin-right: var(--space-xs); color: var(--color-muted); }
      main p { margin-block: var(--space-sm); }
      main li { margin-block: var(--space-2xs); }
      main ul, main ol { padding-left: var(--space-lg); }
      main a { color: var(--color-accent-text); text-decoration-color: color-mix(in oklab, var(--color-accent-text) 45%, transparent); text-underline-offset: 0.2em; }
      main a:hover { text-decoration-color: currentColor; }
      main hr { margin-block: var(--space-xl); }
      .note { padding: var(--space-sm) var(--space-md); border-radius: var(--radius-card); font-size: var(--text-sm); color: var(--color-ink-2); }
      .callout { margin-block: var(--space-md); padding: var(--space-md) var(--space-lg); border-radius: var(--radius-card); background: color-mix(in oklab, var(--color-part) 8%, var(--color-paper-2)); }
      .callout .lede { margin: 0 0 var(--space-2xs); font-size: var(--text-sm); letter-spacing: 0; text-transform: none; }
      main nav.foot { display: flex; flex-wrap: wrap; gap: var(--space-xs) var(--space-lg); margin-top: var(--space-xl); padding: 0; border-top: 0; font-size: var(--text-sm); }
      main nav.foot a { margin-right: 0; }
    </style>`;

/** Inserts `block` before `anchor` (or after it, with `after`) unless `marker` is already in the page. */
function inject(html, page, anchor, block, marker, after = false) {
  if (html.includes(marker)) return html; // already carries it
  if (!html.includes(anchor)) {
    console.error(`no ${anchor.trim()} to inject into: ${page}`);
    process.exit(1);
  }
  return html.replace(anchor, after ? `${anchor}\n${block}` : `\n${block}${anchor}`);
}

function forWeb(html, page) {
  html = inject(html, page, '\n  </head>', `    ${styleBlock()}\n${WEB_ONLY_STYLE}`, '/css/site.css');
  html = inject(html, page, '\n  </head>', WEB_ONLY_HEAD, WEB_ONLY_HEAD.trim());
  html = inject(html, page, '\n  <body>', `    ${headerBlock()}`, 'class="nav site"', true);
  html = inject(html, page, '\n  </body>', `    ${footerBlock()}\n    ${appScript()}`, 'class="foot site"');
  return html;
}

if (!existsSync(APP_PUBLIC)) {
  console.error(
    `app repo not found at ${APP_PUBLIC}\n` +
      'Check it out alongside this repo, or set VIZZIE_APP_PUBLIC.',
  );
  process.exit(1);
}

let drifted = 0;
for (const page of PAGES) {
  const src = join(APP_PUBLIC, page);
  const dest = join(WEB, page);
  if (!existsSync(src)) {
    console.error(`missing source: ${src}`);
    process.exit(1);
  }
  const from = forWeb(readFileSync(src, 'utf8'), page);
  const to = existsSync(dest) ? readFileSync(dest, 'utf8') : null;
  if (from === to) {
    process.stderr.write(`  ok       ${page}\n`);
    continue;
  }
  drifted += 1;
  if (check) {
    process.stderr.write(`  DRIFTED  ${page}\n`);
  } else {
    writeFileSync(dest, from);
    process.stderr.write(`  synced   ${page}${to === null ? ' (new)' : ''}\n`);
  }
}

if (check && drifted) {
  console.error(`\n${drifted} legal page(s) out of sync — run: node tools/sync-legal.mjs`);
  process.exit(1);
}
process.stderr.write(drifted ? `\n${drifted} page(s) updated\n` : '\nall legal pages in sync\n');
