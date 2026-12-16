import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_NAV_PREF, NAV_COOKIE, NAV_DELAYS, NAV_MODES, isNarrow, isRail, navPrefCookie, navPrefFromCookieHeader,
  navPrefFromCookies, navPrefOf, navPrefValue,
} from '../charte/ds/nav-mode.ts';
import { COQUE_FR } from '../charte/ds/coque-fr.ts';

// Norma 3.3 — barre latérale en verre : jetons, rail, survol, réglage de la personne (charte/COQUE.md § 2 ter).
const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f) => readFileSync(path.join(racine, f), 'utf8');
const nocturne = lire('charte/nocturne.css');
const coque = lire('charte/coque.css').replace(/\/\*[\s\S]*?\*\//g, '');
const varsDe = (bloc) => new Set([...bloc.matchAll(/--([a-z0-9-]+):/g)].map((m) => m[1]));
const sombre = varsDe(/^:root \{([\s\S]*?)\n\}/m.exec(nocturne)[1]);
const clair = varsDe(/:root\[data-theme="light"\] \{([\s\S]*?)\n\}/.exec(nocturne)[1]);
const COULEURS = ['glass-bg', 'glass-edge', 'glass-low', 'glass-sink', 'glass-pill', 'glass-pill-shade', 'glass-shade'];

test('jetons du verre : dans :root et redéfinis pour l’affichage clair ; mesures du rail', () => {
  for (const j of [...COULEURS, 'glass-blur', 'radius-xl', 'shell-rail-w', 'shell-float-gap']) assert.ok(sombre.has(j), `--${j} absent de :root`);
  for (const j of COULEURS) assert.ok(clair.has(j), `--${j} absent du bloc clair`);
  assert.match(nocturne, /--radius-xl: 22px;/);
  assert.match(nocturne, /--shell-rail-w: 72px;/);
  assert.match(nocturne, /--shell-float-gap: 12px;/);
});

test('coque.css : panneau de verre, rail et survol au-delà de 1024 px seulement, sans couleur en dur', () => {
  const m = /@media \(min-width: 1025px\) \{([\s\S]*?)\n\}\n/.exec(coque);
  assert.ok(m, 'bloc > 1024 px absent');
  const bloc = m[1];
  assert.match(bloc, /backdrop-filter: blur\(var\(--glass-blur\)\)/);
  assert.match(bloc, /@supports not/, 'repli opaque sans backdrop-filter');
  assert.match(bloc, /border-radius: var\(--radius-xl\)/);
  assert.match(bloc, /\.coque\.is-rail \{ grid-template-columns: calc\(var\(--shell-rail-w\) \+ var\(--shell-float-gap\)\)/);
  assert.match(bloc, /\.coque\.is-rail \.coque-side \{[^}]*position: fixed;/);
  assert.match(bloc, /\.coque\.is-rail \.coque-side\.is-narrow \{ width: var\(--shell-rail-w\); \}/);
  assert.match(bloc, /\.coque-side\.is-narrow \.coque-entry-label,/);
  // Les libellés restent lus par les aides techniques : jamais `display: none` sur eux.
  assert.doesNotMatch(bloc, /\.is-narrow \.coque-entry-label[^{]*\{ display: none/);
  assert.match(coque, /@media \(prefers-reduced-motion: reduce\) \{[^}]*\.coque-side\.is-narrow[^}]*transition: none;/);
  assert.doesNotMatch(coque, /#[0-9a-f]{3,8}\b/i);
  assert.doesNotMatch(coque, /\brgba?\(|\bhsla?\(/i);
});

test('préférence : valeurs du cookie, valeurs inconnues → défaut', () => {
  assert.deepEqual(NAV_MODES, ['auto', 'open', 'rail']);
  assert.deepEqual(NAV_DELAYS, { short: 250, medium: 450, long: 800 });
  assert.deepEqual(DEFAULT_NAV_PREF, { mode: 'auto', delay: 450 });
  assert.equal(NAV_COOKIE, 'atrium-nav');
  assert.deepEqual(navPrefOf('rail.250'), { mode: 'rail', delay: 250 });
  assert.deepEqual(navPrefOf('open.800'), { mode: 'open', delay: 800 });
  assert.deepEqual(navPrefOf('open'), { mode: 'open', delay: 450 });
  assert.deepEqual(navPrefOf('bleu.250'), { mode: 'auto', delay: 250 });
  assert.deepEqual(navPrefOf('rail.300'), { mode: 'rail', delay: 450 });
  assert.deepEqual(navPrefOf(undefined), DEFAULT_NAV_PREF);
  assert.deepEqual(navPrefOf(''), DEFAULT_NAV_PREF);
  assert.equal(navPrefValue({ mode: 'rail', delay: 800 }), 'rail.800');
});

test('lecture et écriture du cookie commun à la suite', () => {
  assert.equal(navPrefCookie({ mode: 'rail', delay: 250 }), 'atrium-nav=rail.250; path=/; max-age=31536000; samesite=lax');
  assert.equal(navPrefCookie({ mode: 'x', delay: 1 }), 'atrium-nav=auto.450; path=/; max-age=31536000; samesite=lax');
  assert.deepEqual(navPrefFromCookies((n) => ({ 'atrium-nav': 'open.250' })[n]), { mode: 'open', delay: 250 });
  assert.deepEqual(navPrefFromCookies(() => undefined), DEFAULT_NAV_PREF);
  assert.deepEqual(navPrefFromCookieHeader('a=1; atrium-nav=rail.800; atrium-theme=light'), { mode: 'rail', delay: 800 });
  assert.deepEqual(navPrefFromCookieHeader('atrium-navx=rail.800'), DEFAULT_NAV_PREF);
  assert.deepEqual(navPrefFromCookieHeader(null), DEFAULT_NAV_PREF);
});

test('rail et réduction selon le mode et le survol', () => {
  assert.equal(isRail({ mode: 'auto', delay: 450 }), true);
  assert.equal(isRail({ mode: 'rail', delay: 450 }), true);
  assert.equal(isRail({ mode: 'open', delay: 450 }), false);
  assert.equal(isNarrow({ mode: 'auto', delay: 450 }, false), true);
  assert.equal(isNarrow({ mode: 'auto', delay: 450 }, true), false);
  assert.equal(isNarrow({ mode: 'rail', delay: 450 }, true), true);
  assert.equal(isNarrow({ mode: 'open', delay: 450 }, false), false);
});

test('composants : classes posées, cookie écrit par navPrefCookie, prop nav facultative', () => {
  const shell = lire('charte/ds/AppShell.tsx');
  const side = lire('charte/ds/Sidebar.tsx');
  assert.match(shell, /isRail\(navPref\) && 'is-rail'/);
  assert.match(shell, /nav\?: NavPref;/);
  assert.match(shell, /document\.cookie = navPrefCookie\(pref\)/);
  assert.match(side, /narrow && 'is-narrow'/);
  assert.match(side, /e\.pointerType === 'touch'/);
  assert.match(side, /setTimeout\(\(\) => setPeek\(true\), navPref\.delay\)/);
  assert.match(side, /e\.key !== 'Escape'/);
  assert.match(side, /triggerLabel=\{t\('Menu behaviour'\)\}/);
  // 3.3.3 : le titre de section réduit à un filet garde une cible de 24 px (WCAG 2.5.8, relevé par Vigie).
  assert.match(coque, /\.coque-side\.is-narrow \.coque-sec-head \{[^}]*min-height: 24px/);
  // 3.3.2 : le tiroir ne prend `is-open` qu'une fois la barre hydratée (barre dans sa propre Suspense, relevé par Crucible).
  assert.match(side, /useSyncExternalStore\(noSubscribe, \(\) => true, \(\) => false\)/);
  assert.match(side, /open && 'is-open'/);
  assert.doesNotMatch(side, /navOpen && 'is-open'/);
  for (const c of ['is-rail', 'is-narrow', 'coque-pin', 'coque-pin-anchor']) assert.ok(coque.includes(`.${c}`), `.${c} absente de coque.css`);
});

test('français de la coque : chaque chaîne source de AppShell et Sidebar a son entrée, différente sauf exceptions', () => {
  const src = ['AppShell.tsx', 'Sidebar.tsx', 'RailNav.tsx'].map((f) => lire(`charte/ds/${f}`)).join('\n');
  const sources = new Set([
    ...[...src.matchAll(/\bt\('([^']+)'\)/g)].map((m) => m[1]),
    ...[...src.matchAll(/: Record<[A-Za-z]+, string> = \{([^}]+)\}/g)].flatMap((m) => [...m[1].matchAll(/: '([^']+)'/g)].map((x) => x[1])),
  ]);
  assert.ok(sources.has('Expand on hover') && sources.has('Medium'));
  const memes = new Set(['Menu', 'Long']);
  for (const s of sources) {
    assert.ok(s in COQUE_FR, `« ${s} » sans traduction française`);
    if (!memes.has(s)) assert.notEqual(COQUE_FR[s], s, `« ${s} » non traduit`);
  }
  const index = lire('charte/ds/index.ts');
  for (const n of ['COQUE_FR', 'navPrefFromCookies', 'NAV_COOKIE', 'NavPref']) assert.match(index, new RegExp(`\\b${n}\\b`));
});

test('COQUE.md documente le panneau de verre, le rail, le survol et le réglage', () => {
  const doc = lire('charte/COQUE.md');
  assert.match(doc, /## 2 ter\. /);
  for (const m of ['atrium-nav', 'is-rail', 'is-narrow', 'navPrefFromCookies', '--shell-rail-w', 'coque-fr.ts']) assert.ok(doc.includes(m), `COQUE.md ne cite pas ${m}`);
});
