// Référentiel de démonstration unique (demo/orvane.json) : forme, unicité, renvois, rôles, séparation des tâches, dates
// relatives, noms interdits. Sans dépendance.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const brut = readFileSync(path.join(racine, 'demo/orvane.json'), 'utf8');
const readme = readFileSync(path.join(racine, 'demo/README.md'), 'utf8');
const demo = JSON.parse(brut);

/** Toutes les chaînes du fichier, avec leur chemin. */
function chaines(v, chemin = '$', out = []) {
  if (typeof v === 'string') out.push([chemin, v]);
  else if (Array.isArray(v)) v.forEach((x, i) => chaines(x, `${chemin}[${i}]`, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) chaines(x, `${chemin}.${k}`, out);
  return out;
}
/** Toutes les valeurs d'une clé donnée, où qu'elle soit. */
function valeurs(v, cle, out = []) {
  if (Array.isArray(v)) v.forEach((x) => valeurs(x, cle, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === cle) out.push(x); valeurs(x, cle, out); }
  return out;
}
const unique = (liste, quoi) => {
  const vus = new Set();
  for (const x of liste) { assert.ok(!vus.has(x), `${quoi} en double : ${x}`); vus.add(x); }
  return vus;
};
const roleDe = (r) => (typeof r === 'string' ? r : r?.role);

const personnes = demo.personnes;
const matricules = unique(personnes.map((p) => p.matricule), 'matricule');
const externes = new Set([...demo.personnes_exterieures, ...demo.personnes_hors_annuaire].map((p) => p.cle));

test('JSON valide, sections attendues, taille moyenne', () => {
  for (const k of ['entreprise', 'zones', 'filiales', 'sites', 'personnes', 'catalogue_roles', 'clients', 'catalogue', 'projets', 'affaires', 'capex', 'vigie', 'cursus', 'crucible'])
    assert.ok(demo[k], k);
  assert.equal(demo.entreprise.nom, 'Orvane Industries');
  assert.equal(demo.filiales.length, 3);
  assert.ok(personnes.length >= 35 && personnes.length <= 50, `${personnes.length} personnes`);
  assert.ok(demo.clients.length >= 10 && demo.clients.length <= 14, `${demo.clients.length} clients`);
  assert.ok(demo.projets.length >= 6 && demo.projets.length <= 10, `${demo.projets.length} projets`);
  assert.ok(demo.capex.length >= 5 && demo.capex.length <= 8, `${demo.capex.length} CAPEX`);
});

test('personnes : un seul identifiant (matricule, adresse), manager connu, site et service du référentiel', () => {
  const sites = new Set(demo.sites.filter((s) => s.actif).map((s) => s.code));
  const services = new Set(demo.organigramme.departements.map((d) => d.code));
  const unites = new Set(demo.organigramme.unites.map((u) => u.code));
  unique(personnes.map((p) => p.email), 'adresse');
  unique(personnes.map((p) => `${p.prenom} ${p.nom}`), 'nom de personne');
  for (const p of personnes) {
    assert.match(p.matricule, /^EMP-[0-9]{4}$/, p.matricule);
    assert.match(p.email, /^[a-z]+(-[a-z]+)*\.[a-z]+(-[a-z]+)*@atrium\.example$/, p.email);
    assert.ok(sites.has(p.site), `${p.matricule} : site ${p.site}`);
    assert.ok(services.has(p.service), `${p.matricule} : service ${p.service}`);
    if (p.unite) assert.ok(unites.has(p.unite), `${p.matricule} : unité ${p.unite}`);
    if (p.manager) assert.ok(matricules.has(p.manager) && p.manager !== p.matricule, `${p.matricule} : manager ${p.manager}`);
  }
  // une seule racine, pas de cycle
  assert.equal(personnes.filter((p) => !p.manager).length, 1);
  const parMat = Object.fromEntries(personnes.map((p) => [p.matricule, p]));
  for (const p of personnes) {
    const vus = new Set();
    for (let q = p; q.manager; q = parMat[q.manager]) { assert.ok(!vus.has(q.matricule), `cycle depuis ${p.matricule}`); vus.add(q.matricule); }
  }
});

test('codes uniques et de la forme des outils', () => {
  unique(valeurs(demo, 'cle'), 'clé');
  unique(demo.sites.map((s) => s.code), 'site');
  for (const s of demo.sites) assert.match(s.code, /^[a-z0-9][a-z0-9_-]{0,39}$/);
  unique(demo.clients.map((c) => c.code), 'code client');
  const code3 = unique(demo.clients.map((c) => c.code3), 'code3');
  for (const c of demo.clients) assert.match(c.code3, /^[A-Z]{3}$/);
  unique(demo.clients.flatMap((c) => c.sites.map((s) => s.code)), 'site client');
  const filiales = new Set(demo.filiales.map((f) => f.code));
  for (const c of demo.clients.filter((c) => c.type === 'subsidiary')) assert.ok(filiales.has(c.filiale), c.code);
  unique(demo.projets.map((p) => p.code_attendu), 'code de projet');
  for (const p of demo.projets) {
    assert.match(p.code_attendu, /^[A-Z]{3}-[0-9]{3,}$/);
    assert.ok(code3.has(p.code_attendu.slice(0, 3)) && p.code_attendu.startsWith(p.client + '-'), p.code_attendu);
  }
  for (const m of demo.catalogue.machines) assert.match(m.code, /^[A-Z]{2,8}-[0-9A-Z]{1,8}$/);
  for (const a of demo.catalogue.articles) assert.match(a.code, /^ART-[0-9]{6}$/);
  for (const t of demo.cursus.titres) assert.match(t.id, /^(formation|habilitation)\.[a-z0-9]+$/);
});

test('renvois : personnes, projets, CAPEX, affaires et sites cités existent', () => {
  const cles = new Set(valeurs(demo, 'cle'));
  for (const [chemin, s] of chaines(demo)) {
    for (const m of s.match(/EMP-[0-9]{4}\b/g) ?? []) assert.ok(matricules.has(m), `${chemin} : ${m}`);
    for (const m of s.match(/\b(prj|cpx|af|sr|es|ac|ev|idee|doc|chrono|ee|tr|inc|n|ecr|ext|int|pp)\.[a-z0-9-]+\b/g) ?? []) {
      if (/\/B[0-9]{2}$/.test(s) && s.startsWith(m)) continue;
      assert.ok(cles.has(m) || cles.has(m.split('/')[0]), `${chemin} : ${m}`);
    }
  }
  const besoins = new Set(demo.capex.flatMap((c) => c.besoins.map((b) => b.cle)));
  for (const b of valeurs(demo, 'besoin')) assert.ok(besoins.has(b), `besoin ${b}`);
  const sitesMatrix = new Set(demo.sites.map((s) => s.code));
  for (const c of demo.capex) assert.ok(sitesMatrix.has(c.site), c.cle);
  for (const e of demo.vigie.evenements) assert.ok(sitesMatrix.has(e.site), e.cle);
});

test('rôles : clés exactes des outils, et chaque rôle de validation tenu', () => {
  const catalogue = Object.fromEntries(Object.entries(demo.catalogue_roles).filter(([k]) => !k.startsWith('_')).map(([o, l]) => [o, new Set(l.map((r) => r.role))]));
  const tenus = {};
  for (const p of [...personnes, ...demo.personnes_exterieures]) {
    for (const [outil, r] of Object.entries(p.roles)) {
      const role = roleDe(r);
      assert.ok(catalogue[outil]?.has(role), `${p.matricule ?? p.cle} : rôle ${outil}/${role} inconnu`);
      (tenus[outil] ??= new Set()).add(role);
      if (outil === 'vigie' && r.cse) tenus.vigie.add('CSE');
    }
    assert.ok(p.roles.clavis, `${p.matricule ?? p.cle} : sans compte Clavis`);
  }
  for (const v of demo.roles_de_validation)
    for (const role of v.roles) assert.ok(tenus[v.outil]?.has(role), `${v.outil} : rôle de validation ${role} tenu par personne`);
});

test('séparation des tâches : le valideur n’est jamais le demandeur', () => {
  const paires = [];
  for (const c of demo.capex) for (const g of c.gates) paires.push([`gate ${c.cle} ${g.gate}`, g.soumise_par, g.decideur]);
  for (const a of demo.affaires) if (a.offre?.revue) paires.push([`offre ${a.cle}`, a.offre.revue.demandeur, a.offre.revue.valideur]);
  for (const e of demo.vigie.etudes_securite) if (e.validee_par) paires.push([`étude ${e.cle}`, e.animee_par, e.validee_par]);
  for (const a of demo.vigie.actions) if (a.verifiee_par) paires.push([`action ${a.cle}`, a.responsable, a.verifiee_par]);
  for (const m of demo.vigie.modifications_techniques) for (const v of Object.values(m.cles_approbation)) paires.push([`ECO ${m.cle}`, m.demandeur, v]);
  for (const r of demo.crucible.regles) paires.push([`règle ${r.code}`, r.proposee_par, r.validee_par]);
  for (const r of demo.crucible.reservations) if (r.confirmee_par) paires.push([`réservation ${r.projet} ${r.ressource}`, r.demandee_par, r.confirmee_par]);
  for (const i of demo.idees) paires.push([`idée ${i.cle}`, i.proposee_par, i.decidee_par]);
  for (const a of demo.cursus.absences) paires.push([`absence ${a.personne}`, a.personne, a.validee_par]);
  for (const s of demo.cursus.sessions) paires.push([`session ${s.titre}`, s.demandee_par, s.acceptee_par]);
  for (const a of demo.ingenium.articles_a_valider) paires.push([`article ${a.article}`, a.propose_par, a.valideur]);
  assert.ok(paires.length >= 30, `${paires.length} contrôles`);
  for (const [quoi, demandeur, valideur] of paires) {
    assert.ok(demandeur && valideur, `${quoi} : demandeur et valideur renseignés`);
    assert.notEqual(demandeur, valideur, quoi);
  }
});

test('dates relatives au jour métier, jamais absolues', () => {
  for (const [chemin, s] of chaines(demo)) {
    assert.doesNotMatch(s, /\b[0-9]{4}-[0-9]{2}-[0-9]{2}\b/, `${chemin} : date absolue`);
    assert.doesNotMatch(s, /(^|[^0-9-])(19|20)[0-9]{2}([^0-9]|$)/, `${chemin} : année absolue « ${s} »`);
  }
  const champsDates = ['quand', 'cree', 'ouvert', 'commande', 'envoyee', 'cloture', 'post_audit', 'livree', 'eta', 'du', 'au', 'debut', 'fin', 'seance', 'echeance', 'expire', 'perdue', 'soumise', 'depart_prevu', 'valide_jusqu_a'];
  for (const c of champsDates)
    for (const v of valeurs(demo, c)) if (typeof v === 'string') assert.match(v, /^J([+-][0-9]+)?$/, `${c} : ${v}`);
  for (const p of demo.projets) for (const v of Object.values(p.jalons)) assert.match(v, /^J[+-][0-9]+$/);
});

test('aucun nom interdit : ancienne appellation de la suite, entreprise réelle, organisme réel', () => {
  const ancien = new RegExp(['ep', 'c ?2 ?i|\\bEP', 'C\\b'].join(''), 'i');
  for (const [nom, texte] of [['demo/orvane.json', brut], ['demo/README.md', readme]]) {
    assert.doesNotMatch(texte, ancien, nom);
    // organismes et lieux réels relevés dans les anciens jeux de démonstration (audit du 1er déc. 2026)
    for (const reel of ['Croix-Rouge', 'Apave', 'AFTRAL', 'INRS', 'Socotec', 'Proman', 'Pasteur', 'Autorité portuaire', 'Port authority'])
      assert.ok(!texte.includes(reel), `${nom} : « ${reel} »`);
  }
  for (const p of personnes) assert.ok(!/\[|\]/.test(p.nom), 'pas de nom entre crochets');
});
