// render-portal.mjs
// Renders SEO landing pages for open-data portals, matching the Vizzie
// marketing site's brand (dark-only, system fonts, no web fonts, no analytics).
//
// Exports:
//   renderPortalPage(portal, stats, ctx) -> full HTML string
//   renderPortalsIndex(portalsByCountry, ctx) -> full HTML string
//   styleBlock / headerBlock / footerBlock / appScript — shared chrome, also
//   used by build-brand.mjs so every generated page matches the homepage
//
// Run directly (`node render-portal.mjs`) to write two sample files.

import { fileURLToPath } from 'node:url';
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** The map thumbnail for an example (/examples/<slug>.webp, cropped from the
 *  studio on the dark basemap), or '' when none has been captured. */
export function exampleThumb(slug) {
  const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'examples', `${slug}.webp`);
  return existsSync(file) ? `/examples/${slug}.webp` : '';
}

// ---------------------------------------------------------------------------
// Social card
// ---------------------------------------------------------------------------

// One shared card for every generated page. LinkedIn, Slack and X all render a
// 1.91:1 image; a real map earns the click in a way a logo never does, so this
// is the Vancouver street-trees example — 150,000 points extruded in 3D.
const socialImage = 'https://www.vizzie.org/og-vancouver-street-trees-v4.png';
const socialImageAlt =
  'Vizzie mapping 150,000 Vancouver street trees in 3D, extruded by height ' +
  'and coloured by genus, with charts alongside';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Escape text for safe interpolation into HTML (element text + attributes). */
export function esc(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Format an integer with en-locale thousands separators, or "—" if nullish. */
function num(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
  return Number(n).toLocaleString('en');
}

/** Clean display name from a label, dropping a trailing " — Country" suffix. */
function cleanName(portal) {
  const label = portal && portal.label ? String(portal.label) : '';
  if (!label) return portal && portal.slug ? String(portal.slug) : 'Open data portal';
  // Strip an em-dash / en-dash / hyphen separated trailing segment.
  const parts = label.split(/\s+[—–-]\s+/);
  return (parts[0] || label).trim();
}

/** One-line human description of a data platform. */
function platformBlurb(platform) {
  const p = (platform || '').toLowerCase();
  if (p.includes('ckan')) {
    return 'CKAN, an open catalogue standard used by many national governments';
  }
  if (p.includes('socrata')) {
    return "Socrata, Tyler Technologies' open-data platform";
  }
  if (p.includes('opendatasoft')) {
    return 'OpenDataSoft, a hosted open-data publishing platform';
  }
  if (p.includes('arcgis')) {
    return "ArcGIS Hub, Esri's open-data platform for geographic data";
  }
  if (!platform) return 'an open-data platform';
  return `${platform}, an open-data platform`;
}

/** Truncate a string to ~max chars on a word boundary. */
function trim(text, max) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  return (sp > 40 ? cut.slice(0, sp) : cut).replace(/[\s,.;:]+$/, '') + '…';
}

// ---------------------------------------------------------------------------
// Shared markup fragments
// ---------------------------------------------------------------------------

/** The inline design-token stylesheet, a subset of the homepage's, plus a few
 *  portal-page extras. Root-relative page => same tokens, same classes. */
export function styleBlock() {
  return `<style>
      /* Overpass, from Highway Gothic (the US road-sign letter), self-hosted so no
         visitor's browser is sent to Google. OFL: /fonts/OFL.txt. */
      @font-face { font-family: "Overpass"; font-style: normal; font-weight: 100 900; font-display: swap;
        src: url("/fonts/overpass-latin.woff2") format("woff2");
        unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
      @font-face { font-family: "Overpass"; font-style: normal; font-weight: 100 900; font-display: swap;
        src: url("/fonts/overpass-latin-ext.woff2") format("woff2");
        unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
      @font-face { font-family: "Overpass"; font-style: italic; font-weight: 100 900; font-display: swap;
        src: url("/fonts/overpass-italic-latin.woff2") format("woff2");
        unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
      :root {
        color-scheme: dark;
        --bg: #0e1116;
        --panel: #161a21;
        --card: #1e242d;
        --line: #272e39;
        --text: #eef0f4;
        --muted: #b4bbc6; /* body text: mid-grey on the dark page read as unfinished */
        --faint: #8a93a2;
        --brand: #d32b96;
        --brand-text: #d949a5; /* 4.5:1 on --bg; the base is 3.78:1 */
        --brand-soft: rgba(211, 43, 150, 0.15);
      }
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html { scroll-behavior: smooth; }
      body {
        background: var(--bg);
        color: var(--text);
        font-family: "Overpass", -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
        -webkit-font-smoothing: antialiased;
        line-height: 1.5;
      }
      button { font-family: inherit; }
      a { color: inherit; }
      /* Vizzie's own dark basemap (Melbourne), pre-dimmed to ~16% over the page
         colour so it reads as texture rather than content. Fixed layer so any
         page length gets the same quiet backdrop instead of flat black. */
      body::before {
        content: "";
        position: fixed;
        inset: 0;
        z-index: -1;
        background: var(--bg-map, url("/bg-basemap-dark.webp")) center / cover no-repeat;
      }

      .wrap { max-width: 1100px; margin: 0 auto; padding: 0 24px; }

      /* Header */
      header.site {
        position: sticky; top: 0; z-index: 20;
        background: var(--bg); border-bottom: 1px solid var(--line);
      }
      header.site .wrap {
        display: flex; align-items: center; justify-content: space-between;
        height: 64px;
      }
      .brand { display: flex; align-items: center; gap: 10px; }
      .brand .word {
        font-size: 22px; font-weight: 800; letter-spacing: 0.02em; color: var(--brand-text);
        /* The wordmark keeps the logo files' face (brand/*.svg), not the page's */
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, Helvetica, Arial, sans-serif;
      }
      .brand .beta { font-size: 13px; font-style: italic; color: var(--muted); }
      .btn {
        display: inline-block; background: var(--brand); color: #fff; border: 0;
        font-weight: 700; font-size: 14px; padding: 10px 18px; border-radius: 4px;
        text-decoration: none; transition: opacity 0.15s ease;
      }
      .btn:hover { opacity: 0.9; }
      /* Secondary actions are plain links, so the one filled button is the action */
      .btn.ghost { background: none; color: var(--text); padding-left: 4px; padding-right: 4px; }
      .btn.ghost:hover { text-decoration: underline; text-underline-offset: 4px; }

      /* Sections */
      section { padding: 64px 0; border-bottom: 0; }
      .kicker { font-size: 16px; font-weight: 700; color: var(--brand-text); margin-bottom: 10px; }
      .kicker a { color: inherit; }
      h1 { font-size: 46px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.1; }
      h2 { font-size: 30px; font-weight: 700; letter-spacing: -0.015em; line-height: 1.2; }
      .lead { font-size: 20px; color: var(--muted); max-width: 720px; margin-top: 18px; }
      .sub { font-size: 17px; color: var(--muted); max-width: 720px; }
      .prose { font-size: 17px; color: var(--muted); max-width: 720px; margin-top: 16px; }
      .prose b { color: var(--text); }
      .prose a { color: var(--brand-text); text-decoration: none; }

      /* Hero */
      .hero {
        display: flex; flex-direction: column; justify-content: center;
        padding: 72px 0;
      }
      .hero .cta-row { margin-top: 30px; display: flex; gap: 20px; flex-wrap: wrap; align-items: center; }

      /* Grids */
      .grid { display: grid; gap: 20px; margin-top: 34px; }
      .g3 { grid-template-columns: repeat(3, 1fr); }
      .g4 { grid-template-columns: repeat(2, 1fr); }
      .card {
        background: var(--panel); border: 1px solid var(--line);
        border-radius: 6px; padding: 24px;
      }
      a.card.example { transition: border-color .15s ease; }
      a.card.example:hover { border-color: var(--brand-text); }
      .card h3 { font-size: 18px; font-weight: 700; margin-bottom: 8px; }
      .card p { font-size: 15px; color: var(--muted); }
      .card .tag { display: block; font-size: 14px; color: var(--muted); margin-bottom: 8px; }
      /* An example with a captured map is the map and its caption, no box */
      a.card.example.has-img { background: none; border: 0; border-radius: 0; padding: 0; }
      a.card.example.has-img:hover h3 { text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 1px; }
      .ex-img { display: block; width: 100%; height: auto; aspect-ratio: 16 / 10; object-fit: cover; border-radius: 4px; margin-bottom: 12px; background: var(--card); }

      /* Stat band */
      .band { background: var(--panel); }
      .stats { display: flex; flex-wrap: wrap; gap: 40px; align-items: baseline; }
      .stat .n { font-size: 40px; font-weight: 700; color: var(--text); letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
      .stat .l { font-size: 14px; color: var(--muted); margin-top: 4px; max-width: 220px; }

      /* Licence / publisher rows (portals-list styling) */
      .portals { columns: 230px 4; column-gap: 28px; margin-top: 28px; }
      .pgrp { break-inside: avoid; margin-bottom: 18px; }
      .phdr {
        font-size: 14px; font-weight: 700; color: var(--text);
        border-bottom: 1px solid var(--line); padding-bottom: 5px; margin-bottom: 7px;
      }
      .prow { display: flex; justify-content: space-between; gap: 12px; font-size: 14px; padding: 3px 0; }
      .prow .pn { color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .prow .pc { color: var(--text); font-weight: 700; font-variant-numeric: tabular-nums; flex: 0 0 auto; }
      .prow a.pn { text-decoration: none; }
      .prow a.pn:hover { color: var(--text); }

      /* Licence headline callout */
      .callout {
        background: var(--panel); border: 1px solid var(--line);
        border-radius: 6px; padding: 22px 24px; margin-top: 6px;
      }
      .callout .big { font-size: 26px; font-weight: 700; letter-spacing: -0.01em; }
      .callout .big b { color: var(--brand-text); }

      /* CTA / final */
      .final h2 { font-size: 30px; }
      .final .sub { margin: 14px 0 0; }
      .final .cta-row { margin-top: 26px; display: flex; align-items: center; gap: 20px; }

      /* Footer */
      footer.site { padding: 40px 0; border: none; }
      footer.site .wrap {
        display: flex; flex-wrap: wrap; gap: 16px; align-items: center;
        justify-content: space-between;
      }
      footer.site a { color: var(--muted); text-decoration: none; font-size: 14px; }
      footer.site a:hover { color: var(--text); }
      footer.site .links { display: flex; gap: 20px; flex-wrap: wrap; }
      footer.site .copy { font-size: 13px; color: var(--faint); }
      footer.site .asof { font-size: 12px; color: var(--faint); width: 100%; }

      @media (max-width: 820px) {
        h1 { font-size: 38px; }
        h2 { font-size: 26px; }
        section { padding: 48px 0; }
        .g3, .g4 { grid-template-columns: 1fr; }
        header.site .brand .beta { display: none; }
      }
    </style>
    <script>
      // One city per visit: the backdrop is a different Vizzie basemap render
      // each session — sticky across pages so navigating doesn't reshuffle
      // the map underfoot. No-JS visitors get Melbourne via the CSS fallback.
      (function () {
        var cities = ['melbourne', 'newyork', 'london', 'paris', 'copenhagen', 'tokyo', 'delhi'];
        var pick;
        try { pick = sessionStorage.getItem('vizzie-bg'); } catch (e) {}
        if (cities.indexOf(pick) === -1) {
          pick = cities[Math.floor(Math.random() * cities.length)];
          try { sessionStorage.setItem('vizzie-bg', pick); } catch (e) {}
        }
        document.documentElement.style.setProperty('--bg-map', 'url(/bg-basemap-' + pick + '.webp)');
      })();
    </script>`;
}

/** Header brand bar (root-relative links). */
export function headerBlock() {
  return `<header class="site">
      <div class="wrap">
        <a class="brand" href="/" style="text-decoration: none">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <polygon points="12,2 22,7 12,12 2,7" fill="#D32B96" />
            <polyline points="2,12 12,17 22,12" stroke="#D32B96" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".65" />
            <polyline points="2,17 12,22 22,17" stroke="#D32B96" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".4" />
          </svg>
          <span class="word">Vizzie</span><span class="beta">beta</span>
        </a>
        <div style="display: flex; gap: 10px; align-items: center">
          <a class="btn ghost" data-app="/">Log in</a>
          <a class="btn" data-app="/#signup">Sign up</a>
        </div>
      </div>
    </header>`;
}

/** Footer (root-relative links) with an optional "data as of" line. */
export function footerBlock(ctx) {
  const asOf = ctx && ctx.generatedDate
    ? `<div class="asof">Data as of ${esc(ctx.generatedDate)}. Counts fetched live from the portal's API.</div>`
    : '';
  return `<footer class="site">
      <div class="wrap">
        <div class="brand">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <polygon points="12,2 22,7 12,12 2,7" fill="#D32B96" />
            <polyline points="2,12 12,17 22,12" stroke="#8A93A2" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" />
            <polyline points="2,17 12,22 22,17" stroke="#5B6472" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <span class="copy">© 2026 Vizzie · Basemap © OpenStreetMap contributors</span>
        </div>
        <div class="links">
          <a href="mailto:hello@vizzie.org">hello@vizzie.org</a>
          <a href="/terms.html">Terms</a>
          <a href="/privacy.html">Privacy</a>
          <a href="/data-deletion.html">Data deletion</a>
        </div>
        ${asOf}
      </div>
    </footer>`;
}

/**
 * Analytics. One shared file rather than the inline PostHog snippet, so the 170+
 * generated pages carry a single cached request and there is one place to change
 * it. See ../analytics.js for why www must share the studio's PostHog project.
 */
export function analyticsBlock() {
  return `<script src="/analytics.js" defer></script>`;
}

/** The data-app resolver script (mirrors the homepage). */
export function appScript(ctx) {
  const appUrl = (ctx && ctx.appUrl) || 'https://app.vizzie.org';
  return `<script>
      var APP_URL = ${JSON.stringify(appUrl)};
      document.querySelectorAll("[data-app]").forEach(function (a) {
        a.setAttribute("href", APP_URL + (a.getAttribute("data-app") || ""));
      });
    </script>`;
}

// ---------------------------------------------------------------------------
// renderPortalPage
// ---------------------------------------------------------------------------

export function renderPortalPage(portal, stats, ctx) {
  portal = portal || {};
  stats = stats || {};
  ctx = ctx || {};
  const siteUrl = ctx.siteUrl || 'https://www.vizzie.org';
  const slug = portal.slug || '';
  const name = cleanName(portal);
  const country = portal.country || portal.countryCode || '';
  // The most specific place the portal serves, written so it reads in a
  // sentence: "for Boston", "for the United States", "with worldwide coverage".
  const NEEDS_THE = new Set(['United States', 'United Kingdom', 'Netherlands', 'European Union']);
  const REGIONAL = {
    Global: 'with worldwide coverage',
    'Asia-Pacific (regional)': 'for the Asia-Pacific region',
    'Pacific (regional)': 'for the Pacific region',
  };
  const placeLabel = portal.city || portal.region || '';
  const forPlace = placeLabel
    ? `for ${placeLabel}`
    : REGIONAL[country] || (country
      ? `for ${NEEDS_THE.has(country) ? 'the ' : ''}${country}`
      : 'for its region');
  const platform = portal.platform || '';
  const baseUrl = portal.baseUrl || '';
  const dataAppValue = portal.dataAppValue || '/';
  const canonical = `${siteUrl}/portals/${slug}/`;

  const count = (stats.count === null || stats.count === undefined) ? null : Number(stats.count);
  const undeclared = (stats.undeclaredPct === null || stats.undeclaredPct === undefined)
    ? null : Number(stats.undeclaredPct);
  const undeclaredWhole = undeclared === null ? null : Math.round(undeclared * 100);
  const licences = Array.isArray(stats.licences) ? stats.licences : [];
  const publishers = Array.isArray(stats.publishers) ? stats.publishers : [];
  const pubCoverage =
    (stats.publisherCoverage === null || stats.publisherCoverage === undefined)
      ? null : Number(stats.publisherCoverage);
  // Below this, a derived list describes so little of the catalogue that it
  // misleads however it is captioned — Nova Scotia names a publisher on 1% of
  // 713 datasets, so a "most active publishers" table there is really seven
  // datasets wearing a hat. Treated as no list at all, the same call as the
  // statistical APIs that have only one publisher. The stats band, the meta
  // description and the section itself all read this one flag, so they cannot
  // disagree about whether the page has a publisher list.
  const PUBLISHER_COVERAGE_FLOOR = 0.1;
  const hasPublishers =
    publishers.length > 0 && !(pubCoverage !== null && pubCoverage < PUBLISHER_COVERAGE_FLOOR);
  const examples = Array.isArray(portal.examples) ? portal.examples : [];
  const rights = stats.rights && stats.rights.classified ? stats.rights : null;
  const dominant = stats.dominantLicence || null;

  // ---- SEO ----
  const blanketLicence = stats.blanketLicence || null;
  const title = `${name} — open datasets, licences & maps · Vizzie`;
  // Only promise what the page actually shows. 61 of these pages had no
  // publisher list at all, and every one still advertised "top publishers" in
  // the search snippet — a click that landed on "coming soon".
  //
  // The count is subject to the same rule, and was not: a portal whose count
  // this site cannot fetch still claimed to publish "thousands of" datasets and
  // still promised "its live dataset count" in the snippet. Neither was on the
  // page. Statistics Sweden read that way on 19 Sep 2026 — PXWeb exposes no
  // catalogue total the site can cheaply read, so there is no number to show.
  //
  // Built as a list rather than glued-together clauses so the commas stay right
  // however many of them survive: "count, licence profile and publishers" reads
  // correctly, and so does a bare "count".
  const promises = [];
  if (count !== null) promises.push('its live dataset count');
  if (blanketLicence) promises.push(`its portal-wide licence (${blanketLicence.cls})`);
  else if (undeclaredWhole !== null) promises.push(`licence profile (${undeclaredWhole}% undeclared)`);
  if (hasPublishers) promises.push('top publishers');
  if (promises.length === 0) promises.push('what it publishes and on what terms');
  const promised =
    promises.length === 1
      ? promises[0]
      : `${promises.slice(0, -1).join(', ')} and ${promises[promises.length - 1]}`;
  const rawDesc =
    (count === null
      ? `${name} is an open-data portal${country ? ` (${country})` : ''} connected live in Vizzie. `
      : `${name} publishes ${num(count)} open datasets${country ? ` (${country})` : ''}. `) +
    `See ${promised}, and map any of it in Vizzie in your browser.`;
  const description = trim(rawDesc, 158);

  // Kicker: country (+ region/city)
  const place = [country, portal.region, portal.city].filter(Boolean);
  const kicker = place.length ? place.join(' · ') : 'Open data portal';

  // Lead one-liner
  const lead = count === null
    ? `The open-data portal ${esc(forPlace)}, connected live in Vizzie. ` +
      `Browse its datasets and map or chart the ones you need.`
    : `${esc(name)} publishes <b style="color:var(--text)">${esc(num(count))}</b> open datasets` +
      ` ${esc(forPlace)}. Browse them live in Vizzie and map or chart the ones you need.`;

  // ---- Stats band ----
  const statCells = [];
  statCells.push(
    `<div class="stat"><div class="n">${esc(num(count))}</div><div class="l">open datasets</div></div>`
  );
  if (hasPublishers) {
    statCells.push(
      `<div class="stat"><div class="n">${esc(num(publishers.length))}+</div><div class="l">publishers</div></div>`
    );
  }
  if (undeclaredWhole !== null) {
    statCells.push(
      `<div class="stat"><div class="n">${undeclaredWhole}%</div><div class="l">of datasets with no declared licence</div></div>`
    );
  }
  if (platform) {
    statCells.push(
      `<div class="stat"><div class="n" style="font-size:34px">${esc(platform)}</div><div class="l">platform</div></div>`
    );
  }

  // ---- What it is ----
  const baseLink = baseUrl
    ? `<a href="${esc(baseUrl)}" target="_blank" rel="noopener">${esc(baseUrl.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>`
    : '';
  const tosClause = portal.tosUrl
    ? ` Reuse terms are set out in the portal's <a href="${esc(portal.tosUrl)}" target="_blank" rel="noopener">terms of service${portal.tosNote ? ` (${esc(portal.tosNote)})` : ''}</a>.`
    : '';
  const whatItIs =
    `<p class="prose"><b>${esc(name)}</b> is the open-data portal ${esc(forPlace)}` +
    `. It runs on ${platformBlurb(platform)}.` +
    `${baseLink ? ` You can browse it directly at ${baseLink}.` : ''}${tosClause}</p>`;

  // ---- Licence profile ----
  // A portal that licenses its whole catalogue at once needs different words
  // from one whose datasets each carry a licence: for a blanket-licensed portal
  // "0% declare no licence" is as misleading as "100% do" — both are literally
  // true, and neither is what a reuser needs to know.
  const blanket = blanketLicence;
  let licenceSection;
  if (blanket) {
    const declaredOwn = licences
      .filter((l) => l && String(l.cls) !== String(blanket.cls))
      .sort((a, b) => (b.count || 0) - (a.count || 0));
    const declaredRows = declaredOwn.length
      ? `<div class="portals" style="columns:230px 2">
          <div class="pgrp"><div class="phdr">Licences declared on individual datasets</div>
            ${declaredOwn.slice(0, 10).map((l) =>
              `<div class="prow"><span class="pn">${esc(l.cls)}</span><span class="pc">${esc(num(l.count))}</span></div>`
            ).join('\n            ')}
          </div>
        </div>`
      : '';
    licenceSection = `
        <div class="callout">
          <div class="big">Licensed <b>portal-wide</b>: ${esc(blanket.cls)}</div>
        </div>
        <p class="prose">${esc(name)} publishes one licence across its whole catalogue, so
          ${blanket.count === null
            ? `every dataset here is covered by it`
            : `${esc(num(blanket.count))} datasets here are covered by it even though they carry no licence
          of their own`}. That is a stronger position than an undeclared catalogue, where nothing grants
          permission at all, but the portal's terms are what govern, so read them before you rely on
          the data. Vizzie resolves each dataset to the same licence and writes the attribution line
          for you when you export or publish.</p>
        ${declaredRows}`;
  } else if (undeclaredWhole !== null) {
    let framing;
    if (undeclaredWhole > 50) {
      framing = `a <b>majority</b> of datasets here declare no licence at all`;
    } else if (undeclaredWhole >= 20) {
      framing = `a <b>significant share</b> of datasets here declare no licence`;
    } else {
      framing = `<b>most datasets here are clearly licensed</b> and only a small share are undeclared`;
    }
    const declared = licences
      .filter((l) => l && String(l.cls).toUpperCase() !== 'UNDECLARED')
      .sort((a, b) => (b.count || 0) - (a.count || 0));
    const licenceRows = declared.length
      ? `<div class="portals" style="columns:230px 2">
          <div class="pgrp"><div class="phdr">Top declared licences</div>
            ${declared.slice(0, 10).map((l) =>
              `<div class="prow"><span class="pn">${esc(l.cls)}</span><span class="pc">${esc(num(l.count))}</span></div>`
            ).join('\n            ')}
          </div>
        </div>`
      : '';
    // What the declared licences permit. This is the question that brings people
    // to a licence page at all, and it is answerable now only because the
    // compliance matrix learned the display-name licence vocabularies — before
    // that, most of these catalogues read as "unknown".
    let rightsClause = '';
    if (rights) {
      const share = (n) => Math.round((n / rights.classified) * 100);
      // A share that rounds to 0% reads as "none", which contradicts the clause
      // after it ("0% carry a share-alike condition, so work built on them...").
      // Below 1%, give the count instead.
      const howMany = (n, one, many) =>
        share(n) === 0 ? `${num(n)} ${n === 1 ? one : many}` : `${share(n)}% ${many.replace(/^datasets? /, '')}`;
      const parts = [];
      if (rights.commercial) {
        parts.push(share(rights.commercial) >= 99
          ? `<b>essentially all of them can be used commercially</b>`
          : `<b>${share(rights.commercial)}% can be used commercially</b>`);
      }
      if (rights.shareAlike) {
        parts.push(rights.shareAlike === 1 && share(1) === 0
          ? `1 dataset carries a share-alike condition, so work built on it has to be published under the same terms`
          : `${howMany(rights.shareAlike, 'dataset carries', 'datasets carry')} a share-alike condition, so work built on them has to be published under the same terms`);
      }
      if (rights.nonCommercial) parts.push(`${howMany(rights.nonCommercial, 'dataset is', 'datasets are')} non-commercial only`);
      if (rights.noDerivatives) parts.push(`${howMany(rights.noDerivatives, 'dataset forbids', 'datasets forbid')} derivatives, which rules out remapping ${rights.noDerivatives === 1 && share(1) === 0 ? 'it' : 'them'}`);
      if (parts.length) {
        rightsClause = `<p class="prose">Of the ${num(rights.classified)} datasets here whose licence
          Vizzie can identify, ${parts.join('; ')}. Attribution is required by almost every open
          licence, and Vizzie writes the attribution line for you when you export or publish.</p>`;
      }
    }
    // portal.notes is the compliance matrix's internal analyst note. It names
    // code identifiers and internal licence positions, so it is never rendered.
    licenceSection = `
        <div class="callout">
          <div class="big"><b>${undeclaredWhole}%</b> of datasets here declare no licence</div>
        </div>
        <p class="prose">On ${esc(name)}, ${framing}.
          <b>"No licence declared" is not the same as public-domain or free-to-use</b>. Undeclared
          data carries no explicit permission to copy, adapt, or redistribute it, so reusers should
          treat it cautiously and check with the publisher before relying on it. Vizzie flags each
          dataset's licence (or its absence) so you can see this before you build.</p>
        ${licenceRows}
        ${rightsClause}`;
  } else {
    const src = portal.licenceSource || 'each dataset';
    licenceSection = `
        <p class="prose">Licences here are declared per dataset via ${esc(src)}. A machine-readable
          summary of the licence mix isn't available yet, but Vizzie surfaces each dataset's declared
          licence (or notes when none is given) as you browse. An <b>undeclared</b> licence is not
          the same as public-domain or free-to-use, so check before you reuse.</p>`;
  }

  // ---- Top publishers ----
  let publisherSection;
  if (hasPublishers) {
    const rows = publishers.slice(0, 8).map((p) =>
      `<div class="prow"><span class="pn">${esc(p.name)}</span><span class="pc">${esc(num(p.count))}</span></div>`
    ).join('\n            ');
    // Where the list was tallied dataset by dataset rather than read from a
    // facet, it only speaks for the datasets that named someone. On some portals
    // that is 4 of 70 — presenting those as "the most active publishers" would
    // be a confident claim about a portal we had barely sampled.
    const thin = pubCoverage !== null && pubCoverage < 0.8;
    const caveat = thin
      ? `<p class="prose" style="margin-top:10px">Only <b>${Math.round(pubCoverage * 100)}%</b> of
          datasets on ${esc(name)} name a publisher, so this covers that part of the catalogue
          rather than all of it.</p>`
      : '';
    publisherSection = `
        <div class="portals" style="columns:260px 2">
          <div class="pgrp"><div class="phdr">Most active publishers</div>
            ${rows}
          </div>
        </div>${caveat}`;
  } else if (publishers.length) {
    // Data exists but covers too little of the catalogue to rank. Say THAT,
    // rather than claiming the portal publishes nothing — it does, on a small
    // fraction of its datasets, and a reader who checks will find it.
    publisherSection =
      `<p class="prose">Only <b>${Math.round((pubCoverage || 0) * 100)}%</b> of datasets on
        ${esc(name)} name a publisher, which is too few to rank the catalogue by. Vizzie still
        surfaces each dataset's own publisher as you browse.</p>`;
  } else {
    // No "coming soon": on a page meant to rank, an unkept promise is worse than
    // an honest absence. Say what the portal does and doesn't expose, the way
    // the licence fallback above does.
    publisherSection =
      `<p class="prose">${esc(name)} doesn't expose a machine-readable breakdown of who
        publishes what, so there's no reliable publisher ranking to show here. Vizzie still
        surfaces each dataset's own publisher as you browse.</p>`;
  }

  // ---- Reference boundaries ----
  // Where Vizzie holds administrative boundaries for a country, say so on that
  // country's portal pages. It is the one thing these pages can offer that the
  // portal itself cannot: the searcher who lands here wants to DO something with
  // the data, and most of this data is published as a table keyed by an area
  // name or code, with no geometry attached. Keyed by country so the next seeded
  // geography is a data change, not a template change.
  // Keyed by "<country>|<region>", because coverage is seeded per region: only
  // Tokyo prefecture is loaded, so a Kanagawa or national portal must NOT claim
  // it — a Yokohama ward table would not join to these boundaries at all.
  const BOUNDARY_COVERAGE = {
    'Japan|Tokyo': {
      heading: 'Ward-level tables, mapped automatically',
      lead:
        "Most of Tokyo's municipal data arrives as a <b style=\"color:var(--text)\">table keyed by ward</b> " +
        '(land use by ward, population by ward, facilities by ward) with no geometry attached. Normally that ' +
        'means tracking down boundary files, matching them to your rows, and fixing the codes that do not line ' +
        'up before you can draw anything.',
      body:
        'Vizzie already holds the boundaries. All <b style="color:var(--text)">62 Tokyo municipalities</b> (the ' +
        '23 special wards plus the 26 cities, 5 towns and 8 villages) are loaded, so a ward-keyed table becomes ' +
        'a map without a join step. Vizzie matches on whichever key your data happens to use:',
      keys: [
        ['Ward name（千代田区）', '\u2713'],
        ['5-digit code (13101)', '\u2713'],
        ['6-digit code (131012)', '\u2713'],
        ['Codes missing a leading zero', '\u2713'],
      ],
      credit:
        'Boundaries: 「国土数値情報（行政区域データ）」（国土交通省）を加工して作成 — MLIT National Land ' +
        'Numerical Information, administrative areas (Tokyo, 2024).',
    },
  };
  const coverage = BOUNDARY_COVERAGE[`${country}|${portal.region || ''}`];
  const boundarySection = !coverage
    ? ''
    : `
    <section>
      <div class="wrap">
        <h2>${esc(coverage.heading)}</h2>
        <p class="prose">${coverage.lead}</p>
        <p class="prose">${coverage.body}</p>

        <div class="portals" style="columns:250px 2">
          <div class="pgrp"><div class="phdr">Keys matched automatically</div>
            ${coverage.keys.map(([k, v]) =>
              `<div class="prow"><span class="pn">${esc(k)}</span><span class="pc">${v}</span></div>`
            ).join('\n            ')}
          </div>
        </div>

        <p class="prose" style="font-size:14px;opacity:.75;margin-top:18px">${esc(coverage.credit)}</p>
      </div>
    </section>
`;

  // ---- Example maps ----
  let exampleSection;
  if (examples.length) {
    exampleSection = `<div class="grid g3">
          ${examples.map((ex) =>
            `<a class="card example${exampleThumb(ex.slug) ? ' has-img' : ''}" data-app="/#example=${esc(ex.slug)}" style="text-decoration:none;color:inherit;display:flex;flex-direction:column">
            ${exampleThumb(ex.slug) ? `<img class="ex-img" src="${exampleThumb(ex.slug)}" width="640" height="400" alt="" loading="lazy">` : ''}
            <h3>${esc(ex.name)}</h3>
            <p>${esc(ex.blurb || '')}</p>
            <span class="openlink" style="margin-top:auto;padding-top:12px;color:var(--brand);font-weight:600;text-decoration:underline;text-underline-offset:4px">Open live</span>
          </a>`
          ).join('\n          ')}
        </div>`;
  } else {
    exampleSection = `<div class="grid g3">
          <a class="card example" data-app="${esc(dataAppValue)}" style="text-decoration:none;color:inherit;display:flex;flex-direction:column">
            <h3>No maps from this portal yet</h3>
            <p>Browse ${esc(name)} in Vizzie and build the first one.</p>
            <span class="openlink" style="margin-top:auto;padding-top:12px;color:var(--brand);font-weight:600;text-decoration:underline;text-underline-offset:4px">Browse this portal</span>
          </a>
        </div>`;
  }

  // ---- JSON-LD ----
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': canonical,
        url: canonical,
        name: title,
        description: description,
        isPartOf: { '@type': 'WebSite', name: 'Vizzie', url: siteUrl },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Open data portals', item: `${siteUrl}/portals/` },
          { '@type': 'ListItem', position: 3, name: name, item: canonical },
        ],
      },
      {
        '@type': 'DataCatalog',
        name: name,
        url: baseUrl || canonical,
        description:
          `${name} is the open-data portal ${forPlace}` +
          `${platform ? `, running on ${platform}` : ''}` +
          `${count !== null ? `, with ${num(count)} datasets` : ''}.`,
        // The licence most of this catalogue carries. schema.org wants one
        // canonical URL, so this is the dominant class rather than the mix —
        // and it is only emitted when the compliance matrix recognised the
        // licence, never inferred from a portal saying nothing.
        ...(dominant && dominant.url ? { license: dominant.url } : {}),
        ...(stats.fetchedAt ? { dateModified: String(stats.fetchedAt).slice(0, 10) } : {}),
        ...(country ? { spatialCoverage: country } : {}),
      },
    ],
  };
  // JSON-LD is safe as-is except for "</" which could break out of the script tag.
  const jsonLdStr = JSON.stringify(jsonLd).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(canonical)}" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />

    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${esc(canonical)}" />
    <meta property="og:site_name" content="Vizzie" />
    <meta property="og:image" content="${esc(socialImage)}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${esc(socialImageAlt)}" />

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${esc(socialImage)}" />
    <meta name="twitter:image:alt" content="${esc(socialImageAlt)}" />

    <script type="application/ld+json">${jsonLdStr}</script>
    ${styleBlock()}
    ${analyticsBlock()}
  </head>
  <body>
    ${headerBlock()}

    <!-- Hero -->
    <section class="hero">
      <div class="wrap">
        <div class="kicker">${esc(kicker)}</div>
        <h1>${esc(name)}</h1>
        <p class="lead">${lead}</p>
        <div class="cta-row">
          <a class="btn" data-app="${esc(dataAppValue)}">Browse this portal in Vizzie</a>
          ${baseUrl ? `<a class="btn ghost" href="${esc(baseUrl)}" target="_blank" rel="noopener">Visit ${esc(name)} ↗</a>` : ''}
        </div>
      </div>
    </section>

    <!-- Stats band -->
    <section class="band">
      <div class="wrap">
        <div class="stats">
          ${statCells.join('\n          ')}
        </div>
      </div>
    </section>

    <!-- What it is -->
    <section>
      <div class="wrap">
        <h2>About ${esc(name)}</h2>
        ${whatItIs}
      </div>
    </section>

    <!-- Licence profile -->
    <section>
      <div class="wrap">
        <h2 style="margin-bottom:20px">Licences and reuse</h2>
        ${licenceSection}
      </div>
    </section>

    <!-- Top publishers -->
    <section>
      <div class="wrap">
        <h2>Top publishers</h2>
        ${publisherSection}
      </div>
    </section>

    <!-- Example maps -->
    <section>
      <div class="wrap">
        <h2>Example maps built from it</h2>
        ${exampleSection}
      </div>
    </section>${boundarySection}

    <!-- Final CTA -->
    <section class="final">
      <div class="wrap">
        <h2>Browse ${esc(name)} in Vizzie</h2>
        <p class="sub">No download, no GIS specialist. Opens in Vizzie.</p>
        <div class="cta-row">
          <a class="btn" data-app="${esc(dataAppValue)}">Browse this portal in Vizzie</a>
        </div>
      </div>
    </section>

    ${footerBlock(ctx)}
    ${appScript(ctx)}
  </body>
</html>
`;
}

// ---------------------------------------------------------------------------
// renderPortalsIndex
// ---------------------------------------------------------------------------

export function renderPortalsIndex(portalsByCountry, ctx) {
  portalsByCountry = Array.isArray(portalsByCountry) ? portalsByCountry : [];
  ctx = ctx || {};
  const siteUrl = ctx.siteUrl || 'https://www.vizzie.org';
  const canonical = `${siteUrl}/portals/`;

  // Counted from what was actually built, not typed in. The hardcoded "170
  // portals across 28 countries" outlived two rounds of additions and was
  // wrong on the day it shipped the third.
  const portalCount = portalsByCountry.reduce((n, g) => n + (g.portals?.length || 0), 0);
  const countryCount = portalsByCountry.length;
  const datasetTotal = portalsByCountry.reduce(
    (n, g) => n + (g.portals || []).reduce((m, p) => m + (p.count || 0), 0),
    0
  );

  const title = 'Open data portals — the full list · Vizzie';
  const description = trim(
    `Browse every open-data portal Vizzie connects to — ${portalCount} national and city ` +
      `catalogues across ${countryCount} countries and regions. See each portal's live dataset ` +
      'count and licence profile, and turn any of it into a map. No download.',
    158
  );

  const groups = portalsByCountry.map((g) => {
    const rows = (Array.isArray(g.portals) ? g.portals : []).map((p) =>
      `<div class="prow"><a class="pn" href="/portals/${esc(p.slug)}/">${esc(p.name)}</a><span class="pc">${esc(num(p.count))}</span></div>`
    ).join('\n            ');
    return `<div class="pgrp"><div class="phdr">${esc(g.country)}</div>
            ${rows}
          </div>`;
  }).join('\n          ');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': canonical,
        url: canonical,
        name: title,
        description: description,
        isPartOf: { '@type': 'WebSite', name: 'Vizzie', url: siteUrl },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Open data portals', item: canonical },
        ],
      },
    ],
  };
  const jsonLdStr = JSON.stringify(jsonLd).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(canonical)}" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />

    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${esc(canonical)}" />
    <meta property="og:site_name" content="Vizzie" />
    <meta property="og:image" content="${esc(socialImage)}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${esc(socialImageAlt)}" />

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${esc(socialImage)}" />
    <meta name="twitter:image:alt" content="${esc(socialImageAlt)}" />

    <script type="application/ld+json">${jsonLdStr}</script>
    ${styleBlock()}
    ${analyticsBlock()}
  </head>
  <body>
    ${headerBlock()}

    <!-- Hero -->
    <section class="hero">
      <div class="wrap">
        <div class="kicker">Open data portals</div>
        <h1>Open data portals</h1>
        <p class="lead">
          Vizzie connects to <b style="color:var(--text)">${portalCount} open-data portals</b> across
          ${countryCount} countries and regions — national catalogues, state and city portals, and
          global statistical sources. Together they publish <b style="color:var(--text)">${num(datasetTotal)}</b>
          datasets. Pick one to see its live dataset count, licence profile, and top publishers,
          then turn any dataset into a map. Nothing to download.
        </p>
        <div class="cta-row">
          <a class="btn" data-app="/#signup">Sign up free</a>
          <a class="btn ghost" href="/#examples">See example maps</a>
        </div>
      </div>
    </section>

    <!-- Portals index -->
    <section class="band">
      <div class="wrap">
        <div class="kicker">The full list</div>
        <h2 style="margin-bottom:8px">Every portal, by country.</h2>
        <div class="portals">
          ${groups}
        </div>
      </div>
    </section>

    ${footerBlock(ctx)}
    ${appScript(ctx)}
  </body>
</html>
`;
}

// ---------------------------------------------------------------------------
// CLI self-test
// ---------------------------------------------------------------------------

function isMain() {
  try {
    return process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
  } catch {
    return false;
  }
}

if (isMain()) {
  const here = dirname(fileURLToPath(import.meta.url));
  const ctx = {
    siteUrl: 'https://www.vizzie.org',
    appUrl: 'https://app.vizzie.org',
    generatedDate: '2026-08-22',
  };

  const portal = {
    slug: 'data-gov-au',
    connectorType: 'ckan',
    baseUrl: 'https://data.gov.au/data',
    label: 'data.gov.au — Australia',
    countryCode: 'AU',
    country: 'Australia',
    region: '',
    city: '',
    platform: 'CKAN',
    tosUrl: 'https://data.gov.au/about',
    tosNote: 'CC BY 4.0 default',
    licenceSource: 'the CKAN "license_id" field',
    auth: 'none',
    notes: 'Most agencies default to CC BY 4.0, but a large tail of datasets leave the licence field blank.',
    dataAppValue: '/#portal=ckan:data.gov.au/data',
    examples: [
      { slug: 'au-fuel-prices', name: 'Fuel prices', blurb: 'Live retail fuel prices across the country, mapped by station.' },
      { slug: 'au-schools', name: 'School locations', blurb: 'Every registered school, sized by enrolment and coloured by sector.' },
    ],
  };

  const stats = {
    count: 141031,
    undeclaredPct: 0.706,
    licences: [
      { cls: 'CC-BY-4.0', count: 23972 },
      { cls: 'UNDECLARED', count: 111196 },
      { cls: 'CC0-1.0', count: 3211 },
    ],
    publishers: [
      { name: 'NSW Government', count: 8520 },
      { name: 'Geoscience Australia', count: 4102 },
      { name: 'Bureau of Meteorology', count: 2988 },
    ],
    ok: true,
    fetchedAt: '2026-08-22T00:00:00Z',
  };

  const pagePath = join(here, '_sample-portal.html');
  const indexPath = join(here, '_sample-index.html');

  writeFileSync(pagePath, renderPortalPage(portal, stats, ctx), 'utf8');

  const portalsByCountry = [
    {
      country: 'Australia',
      code: 'AU',
      portals: [
        { slug: 'data-gov-au', name: 'data.gov.au', count: 141031 },
        { slug: 'nsw', name: 'New South Wales', count: 17000 },
        { slug: 'melbourne', name: 'City of Melbourne', count: 239 },
      ],
    },
    {
      country: 'United States',
      code: 'US',
      portals: [
        { slug: 'data-gov', name: 'Data.gov', count: 548644 },
        { slug: 'nyc', name: 'NYC Open Data', count: 2396 },
      ],
    },
  ];

  writeFileSync(indexPath, renderPortalsIndex(portalsByCountry, ctx), 'utf8');

  console.log('Wrote', pagePath);
  console.log('Wrote', indexPath);
}
