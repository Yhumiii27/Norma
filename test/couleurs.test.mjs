// Norma 3.5 — règle 60/30/10 (charte/COQUE.md § 1 bis) : jetons du ton secondaire, contrastes, zones de la coque.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f) => readFileSync(path.join(racine, f), 'utf8');
const nocturne = lire('charte/nocturne.css');
const coque = lire('charte/coque.css').replace(/\/\*[\s\S]*?\*\//g, '');
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const palette = (bloc) => Object.fromEntries([...bloc.matchAll(/--(color-[a-z0-9-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]));
const sombre = palette(/^:root \{([\s\S]*?)\n\}/m.exec(nocturne)[1]);
const clair = { ...sombre, ...palette(/:root\[data-theme="light"\] \{([\s\S]*?)\n\}/.exec(nocturne)[1]) };
const JETONS = ['color-secondary', 'color-secondary-2', 'color-secondary-line', 'color-on-accent'];

test('jetons du ton secondaire et du texte sur l’accent, dans les deux affichages', () => {
  const blocClair = /:root\[data-theme="light"\] \{([\s\S]*?)\n\}/.exec(nocturne)[1];
  for (const j of JETONS) {
    assert.ok(sombre[j], `--${j} absent de :root`);
    assert.ok(blocClair.includes(`--${j}:`), `--${j} absent du bloc clair`);
  }
  assert.equal(sombre['color-secondary'], '#262a60', 'bleu nuit (décision du 16 décembre 2026)');
});

test('contrastes AA : textes sur le ton secondaire, texte sur l’accent plein', () => {
  for (const [nom, t] of Object.entries({ sombre, clair })) {
    for (const texte of ['color-text', 'color-neutral-300', 'color-neutral-400']) {
      const r = ratio(t[texte], t['color-secondary']);
      assert.ok(r >= 4.5, `--${texte} sur --color-secondary (${nom}) : ${r.toFixed(2)}:1`);
    }
    for (const texte of ['color-text', 'color-neutral-300']) {
      const r = ratio(t[texte], t['color-secondary-2']);
      assert.ok(r >= 4.5, `--${texte} sur --color-secondary-2 (${nom}) : ${r.toFixed(2)}:1`);
    }
    const r = ratio(t['color-on-accent'], t['color-accent']);
    assert.ok(r >= 4.5, `--color-on-accent sur --color-accent (${nom}) : ${r.toFixed(2)}:1`);
  }
});

test('zones du ton secondaire (≈ 30 %) et de l’accent plein (≈ 10 %) dans la coque', () => {
  const regle = (sel) => {
    const m = new RegExp(`(?:^|\\n)${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`).exec(coque);
    assert.ok(m, `règle ${sel} absente`);
    return m[1];
  };
  assert.match(regle('.coque-side'), /background: var\(--color-secondary\)/);
  assert.match(coque, /\.coque-header \{\s*padding: [^}]*background: var\(--color-secondary\)/);
  assert.match(regle('.coque-objtabs-groups'), /background: var\(--color-secondary\)/);
  assert.match(coque, /\.coque-entry\[aria-current='page'\] \{ background: var\(--color-accent\); color: var\(--color-on-accent\); \}/);
  assert.match(coque, /\.coque-seg-opt\[aria-current='page'\] \{ color: var\(--color-on-accent\); background: var\(--color-accent\);/);
  assert.match(coque, /\.coque-kpi\.is-lead \{ background: var\(--color-accent\);/);
  assert.match(nocturne, /\.btn-primary \{ color: var\(--color-on-accent\); background: var\(--color-accent\);/);
  // Gris discrets ramenés à -400 dans les zones secondaires (AA).
  assert.match(coque, /--color-neutral-500: var\(--color-neutral-400\);/);
  assert.match(coque, /\.coque-crumb a \{ color: var\(--color-neutral-300\); \}/);
  assert.match(lire('charte/COQUE.md'), /## 1 bis\. Couleurs : règle 60\/30\/10/);
});
