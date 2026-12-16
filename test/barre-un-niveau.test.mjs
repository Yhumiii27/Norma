import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RAIL_MAX_ROWS, activeObjectTab, railProblem, railRows } from '../charte/ds/coque-rules.ts';
import { TOOL_BASE } from '../charte/ds/base-nav.ts';

// Norma 3.4 — barre à un niveau (charte/COQUE.md § 2 quater), réponses par défaut Q1 à Q5 validées le 16 décembre 2026.
const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f) => readFileSync(path.join(racine, f), 'utf8');
const coque = lire('charte/coque.css').replace(/\/\*[\s\S]*?\*\//g, '');

test('lignes du rail : tronc commun + une par section + sélecteurs + la personne, 12 au plus', () => {
  assert.equal(RAIL_MAX_ROWS, 12);
  assert.equal(railRows({ base: 5, sections: 6 }), 12);
  assert.equal(railRows({ base: 5, sections: 4, selectors: 1 }), 11);
  assert.equal(railProblem({ base: 5, sections: 6 }), '6 sections (5 at most)');
  assert.equal(railProblem({ base: 5, sections: 5, selectors: 2 }), '13 rows (12 at most)');
  assert.equal(railProblem({ base: 5, sections: 5, selectors: 2 }, 14), null);
  assert.equal(railProblem({ base: 5, sections: 5 }), null);
});

test('le tronc commun de chaque outil laisse la place de cinq sections', () => {
  for (const [outil, b] of Object.entries(TOOL_BASE)) {
    const base = 3 + b.extras.length;
    assert.equal(railProblem({ base, sections: 5 }), null, outil);
  }
});

test('onglets d’un objet : la page dont le chemin est le plus long préfixe, sinon la première', () => {
  const groups = [
    { label: 'Cycle', pages: [{ href: '/capex/X', label: 'Synthèse' }, { href: '/capex/X/actions', label: 'Actions' }] },
    { label: 'Budget', pages: [{ href: '/capex/X/budget', label: 'Budget' }, { href: '/capex/X/budget-moc', label: 'MoC' }] },
  ];
  assert.deepEqual(activeObjectTab(groups, '/capex/X'), { group: 0, page: 0 });
  assert.deepEqual(activeObjectTab(groups, '/capex/X/actions/12'), { group: 0, page: 1 });
  assert.deepEqual(activeObjectTab(groups, '/capex/X/budget/lines?tab=2'), { group: 1, page: 0 });
  assert.deepEqual(activeObjectTab(groups, '/capex/X/budget-moc'), { group: 1, page: 1 });
  assert.deepEqual(activeObjectTab(groups, '/capex/X/'), { group: 0, page: 0 });
  assert.deepEqual(activeObjectTab(groups, '/ailleurs'), { group: 0, page: 0 });
});

test('coque.css : barre fixe dans les trois réglages, volet, accordéon et onglets, sans couleur en dur', () => {
  const bloc = /@media \(min-width: 1025px\) \{([\s\S]*?)\n\}\n/.exec(coque)[1];
  assert.match(bloc, /\.coque-side,\s*\.coque\.is-rail \.coque-side \{[^}]*position: fixed;/);
  assert.match(bloc, /\.coque > \.coque-main \{ grid-column: 2; \}/);
  for (const c of ['coque-rail-head', 'coque-rail-items', 'coque-rail-caret', 'coque-flyout', 'coque-flyout-title', 'coque-objtabs', 'coque-objtabs-group']) {
    assert.ok(coque.includes(`.${c}`), `.${c} absente`);
  }
  assert.match(coque, /\.coque-side\.is-narrow \.coque-rail-caret \{ display: none; \}/);
  assert.match(coque, /\.coque-flyout \{[^}]*position: fixed;[^}]*z-index: 44;/);
  assert.match(coque, /\.coque-objtabs-group \{ min-height: var\(--touch-target\); \}|\.coque-seg-opt, \.coque-objtabs-group \{ min-height: var\(--touch-target\); \}/);
  assert.doesNotMatch(coque, /#[0-9a-f]{3,8}\b/i);
  assert.doesNotMatch(coque, /\brgba?\(|\bhsla?\(/i);
});

test('composants : RailSections, RailSection, ObjectTabs exportés ; le clic sur une icône de section n’attend pas le survol', () => {
  const index = lire('charte/ds/index.ts');
  for (const n of ['RailSections', 'RailSection', 'ObjectTabs', 'RAIL_MAX_ROWS', 'railProblem', 'activeObjectTab']) assert.match(index, new RegExp(`\\b${n}\\b`));
  const rail = lire('charte/ds/RailNav.tsx');
  assert.match(rail, /createPortal\(/, 'volet hors du panneau de verre');
  assert.match(rail, /NAV_DELAYS\.short/, 'arrêt court en mode « toujours réduite »');
  assert.match(rail, /e\.key !== 'Escape'/);
  assert.match(rail, /aria-expanded=/);
  const side = lire('charte/ds/Sidebar.tsx');
  assert.match(side, /closest\('a, \.coque-rail-head'\)/);
});

test('COQUE.md décrit la barre à un niveau', () => {
  const doc = lire('charte/COQUE.md');
  assert.match(doc, /## 2 quater\. Barre à un niveau/);
  for (const m of ['RailSections', 'RailSection', 'ObjectTabs', 'RAIL_MAX_ROWS', 'railProblem', '1366 × 768']) assert.ok(doc.includes(m), m);
});
