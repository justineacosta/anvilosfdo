import test from 'node:test';
import assert from 'node:assert/strict';
import { fixtureFiles } from '../helpers/design.mjs';
import { parseScreen, parseCanvas } from '../../plugins/anvilos-core/engine/lib/design.mjs';

const F = fixtureFiles();
const home = () => parseScreen('Home.dc.html', F['project/Home.dc.html']);

test('parseScreen extracts components, links, tokens, tweaks and copy', () => {
  const s = home();
  const buttons = s.components.filter(c => c.name === 'Button');
  assert.equal(buttons.length, 2);
  assert.deepEqual(buttons.map(b => b.attrs.variant), ['primary', 'secondary']);
  assert.equal(buttons[0].ns, 'AcmeDS_1');
  assert.equal(buttons[0].text, 'New booking');
  const tag = s.components.find(c => c.name === 'Tag');
  assert.equal(tag.attrs.tone, 'neutral');
  assert.deepEqual(s.links, ['Detail.dc.html']);
  assert.deepEqual(s.tokens, ['--color-primary', '--space-md']);
  assert.deepEqual(s.tweaks, ['dark']);
  assert.equal(s.loops, 1);
  assert.equal(s.rawColors, 0);
  assert.ok(s.title.length > 0);
  assert.ok(s.copy.includes("Today's bookings"));
  assert.ok(s.headings.includes('Up next'));
  assert.deepEqual(s.errors, []);
});

test('parseScreen counts raw colours', () => {
  assert.equal(parseScreen('Phone.dc.html', F['project/Phone.dc.html']).rawColors, 1);
});

test('parseScreen ignores holes and hint attributes', () => {
  const s = home();
  assert.ok(s.copy.every(t => !t.includes('{{')));
  assert.ok(s.components.every(c => !Object.keys(c.attrs).some(k => k.startsWith('hint-'))));
});

test('parseScreen reports malformed markup per screen without throwing', () => {
  const s = parseScreen('Bad.dc.html', '<x-dc><div><span></x-dc>');
  assert.ok(s.errors.length > 0);
});

test('parseCanvas reads boards in order with page/fill/interactive flags', () => {
  const c = parseCanvas(JSON.parse(F['project/canvas.json']));
  assert.equal(c.title, 'Acme Bookings');
  assert.deepEqual(c.order, ['Home.dc.html', 'Detail.dc.html', 'Phone.dc.html']);
  const h = c.boards.find(b => b.path === 'Home.dc.html');
  assert.equal(h.fill, true);
  assert.equal(h.interactive, true);
  assert.equal(h.title, 'Home');
  assert.deepEqual([h.w, h.h], [1440, 1000]);
  assert.equal(c.boards.find(b => b.path === 'Phone.dc.html').fill, false);
  assert.deepEqual(c.designSystems, [{ namespace: 'acme', title: 'Acme DS', artifact: 'https://claude.ai/artifact/EXAMPLE', version: '1' }]);
});

// ---- Task 2: fingerprints and change classification ----
import { screenFingerprints, diffSnapshots } from '../../plugins/anvilos-core/engine/lib/design.mjs';

function data(files) {
  const screens = new Map();
  for (const [rel, html] of Object.entries(files)) {
    if (!rel.endsWith('.dc.html') || rel.startsWith('project/ds/')) continue;
    const p = rel.slice('project/'.length);
    screens.set(p, { info: parseScreen(p, html), fingerprints: screenFingerprints(html) });
  }
  return { canvas: parseCanvas(JSON.parse(files['project/canvas.json'])), screens, tokens: JSON.parse(files['project/ds/acme/tokens.json']), fingerprint: 'x' };
}
const kindOf = (d, p) => d.screens.find(s => s.path === p).kind;

test('fingerprints ignore CRLF and attribute order', () => {
  const h = F['project/Home.dc.html'];
  const a = screenFingerprints(h);
  assert.deepEqual(screenFingerprints(h.replace(/\n/g, '\r\n')), a);
  assert.deepEqual(screenFingerprints(h.replace('variant="primary" size="sm"', 'size="sm" variant="primary"')), a);
  for (const k of ['structure', 'style', 'copy', 'whole']) assert.match(a[k], /^[0-9a-f]{64}$/);
});

test('copy-only edit is classified copy', () => {
  const b = fixtureFiles();
  b['project/Home.dc.html'] = b['project/Home.dc.html'].replace("Today's bookings", "Tomorrow's bookings");
  assert.equal(kindOf(diffSnapshots(data(F), data(b)), 'Home.dc.html'), 'copy');
});

test('style edit is classified style', () => {
  const b = fixtureFiles();
  b['project/Home.dc.html'] = b['project/Home.dc.html'].replace('gap: 24px', 'gap: 32px');
  const d = diffSnapshots(data(F), data(b));
  assert.equal(kindOf(d, 'Home.dc.html'), 'style');
  assert.equal(kindOf(d, 'Detail.dc.html'), 'unchanged');
  assert.equal(d.changed, 1);
});

test('structure edit is classified layout', () => {
  const b = fixtureFiles();
  b['project/Home.dc.html'] = b['project/Home.dc.html'].replace('<h2 style="margin: 0">Up next</h2>', '<h2 style="margin: 0">Up next</h2><div></div>');
  assert.equal(kindOf(diffSnapshots(data(F), data(b)), 'Home.dc.html'), 'layout');
});

test('token value change marks screens that use it as style', () => {
  const b = fixtureFiles();
  const t = JSON.parse(b['project/ds/acme/tokens.json']);
  t.color.tokens[0].value.light = '#000000';
  b['project/ds/acme/tokens.json'] = JSON.stringify(t);
  const d = diffSnapshots(data(F), data(b));
  assert.equal(kindOf(d, 'Home.dc.html'), 'style');
  assert.equal(kindOf(d, 'Phone.dc.html'), 'unchanged');
  assert.deepEqual(d.tokens, [{ name: 'color-primary', from: { light: '#cc785c', dark: '#e08a6e' }, to: { light: '#000000', dark: '#e08a6e' } }]);
});

test('added and removed screens', () => {
  const b = fixtureFiles();
  delete b['project/Phone.dc.html'];
  b['project/New.dc.html'] = F['project/Detail.dc.html'];
  const d = diffSnapshots(data(F), data(b));
  assert.equal(kindOf(d, 'Phone.dc.html'), 'removed');
  assert.equal(kindOf(d, 'New.dc.html'), 'added');
});

test('declined fingerprints suppress a repeated change', () => {
  const b = fixtureFiles();
  b['project/Home.dc.html'] = b['project/Home.dc.html'].replace('gap: 24px', 'gap: 32px');
  const observed = data(b);
  const declined = [{ screen: 'Home.dc.html', fingerprints: observed.screens.get('Home.dc.html').fingerprints }];
  const d = diffSnapshots(data(F), observed, declined);
  assert.equal(kindOf(d, 'Home.dc.html'), 'unchanged');
  assert.equal(d.changed, 0);
});

// ---- Task 3: token conversion ----
import { convertTokens, flattenTokens } from '../../plugins/anvilos-core/engine/lib/design.mjs';
const TOK = JSON.parse(F['project/ds/acme/tokens.json']);
const block = (css, sel) => { const i = css.indexOf(sel + '{'); return i < 0 ? '' : css.slice(i, css.indexOf('}', i) + 1); };

test('css: light in :root, dark in [data-theme="dark"]', () => {
  const { output } = convertTokens(TOK, 'css');
  const root = block(output, ':root'), dark = block(output, '[data-theme="dark"]');
  assert.ok(root.includes('--color-primary: #cc785c;'));
  assert.ok(dark.includes('--color-primary: #e08a6e;'));
  assert.ok(root.includes('--color-canvas: #faf9f5;'));
  assert.ok(!dark.includes('--color-canvas'));
  assert.ok(root.includes('--shadow-soft: 0 1px 3px rgba(0,0,0,.1);'));
  assert.ok(dark.includes('--shadow-soft: 0 1px 3px rgba(0,0,0,.5);'));
  assert.ok(root.includes('--space-md: 16px;'));
  assert.ok(root.includes('--font-sans: Inter, sans-serif;'));
  assert.ok(root.includes('--font-body-md: 400 16px/1.5 var(--font-sans);'));
});

test('json: flat map with kinds', () => {
  const flat = flattenTokens(TOK);
  assert.deepEqual(flat['space-md'], { light: '16px', kind: 'spacing' });
  assert.deepEqual(flat['color-primary'], { light: '#cc785c', dark: '#e08a6e', kind: 'color', usage: 'Brand colour.' });
  assert.equal(flat['shadow-soft'].kind, 'shadow');
  assert.equal(flat['font-sans'].kind, 'font');
  assert.deepEqual(flat['font-body-md'], { light: '400 16px/1.5 var(--font-sans)', kind: 'type' });
  const json = JSON.parse(convertTokens(TOK, 'json').output);
  assert.deepEqual(json.tokens['radius-sm'], { light: '4px', kind: 'radius' });
  assert.deepEqual(json.passthrough, { motion: {} });
});

test('tailwind: theme.extend referencing variables', () => {
  const { output } = convertTokens(TOK, 'tailwind');
  assert.ok(output.startsWith('export default'));
  for (const s of ['"color-primary": "var(--color-primary)"', '"space-md": "16px"', 'borderRadius', 'boxShadow', 'fontFamily']) assert.ok(output.includes(s), s);
});

test('unknown sections are reported', () => {
  assert.deepEqual(convertTokens(TOK, 'css').notConverted, ['motion']);
  assert.deepEqual(convertTokens(TOK, 'tailwind').notConverted, ['motion']);
  assert.deepEqual(convertTokens(TOK, 'json').notConverted, []);
});

test('no design system and unknown format', () => {
  assert.throws(() => convertTokens(null, 'css'), e => e.code === 'NO_DESIGN_SYSTEM' && e.exitCode === 1);
  assert.throws(() => convertTokens(TOK, 'scss'), e => e.code === 'USAGE');
});

// ---- Task 4: snapshots ----
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { makeDir, cleanup } from '../helpers/fixture.mjs';
import { makeSnapshot } from '../helpers/design.mjs';
import { verifySnapshot, storeSnapshot, loadSnapshot, readManifest } from '../../plugins/anvilos-core/engine/lib/design.mjs';

const withDirs = (fn) => { const a = makeDir(), b = makeDir(); try { return fn(a, b); } finally { cleanup(a); cleanup(b); } };
const snapRoot = (proj) => path.join(proj, '.anvilos', 'deliveries', 'd1', 'design');

test('verifySnapshot accepts the fixture and loadSnapshot returns the shared shape', () => withDirs((src) => {
  makeSnapshot(src);
  const v = verifySnapshot(src);
  assert.equal(v.files.length, 7);
  const s = loadSnapshot(src);
  assert.deepEqual([...s.screens.keys()], ['Home.dc.html', 'Detail.dc.html', 'Phone.dc.html']);
  assert.equal(s.screens.get('Home.dc.html').info.components.length, 3);
  assert.match(s.screens.get('Home.dc.html').fingerprints.whole, /^[0-9a-f]{64}$/);
  assert.equal(s.tokens.name, 'Acme DS');
  assert.equal(s.dsFolder, 'acme');
  assert.match(s.fingerprint, /^[0-9a-f]{64}$/);
  assert.equal(readManifest(src).source.slug, 'fixture-slug');
}));

test('rejects unsafe manifest paths before copying anything', () => {
  for (const bad of ['../x.dc.html', '/abs.dc.html', 'project\a.dc.html', 'project/ds/../../x.css', 'project//a.dc.html']) {
    withDirs((src, proj) => {
      makeSnapshot(src, { manifest: m => m.files.push({ path: bad, sha256: '0'.repeat(64), size: 1 }) });
      assert.throws(() => storeSnapshot(proj, 'd1', src), e => e.code === 'RULE_DESIGN' && e.exitCode === 2, bad);
      assert.equal(existsSync(path.join(snapRoot(proj), 'snapshots')), false, bad);
    });
  }
});

test('rejects disallowed files unless they are only listed as excluded', () => withDirs((src) => {
  makeSnapshot(src, { extra: { 'project/ds/acme/components/bundle.js': 'window.x=1' } });
  assert.throws(() => verifySnapshot(src), e => e.code === 'RULE_DESIGN' && /not allowed/.test(e.message));
}));

test('excluded bundle is accepted when listed by hash only', () => withDirs((src) => {
  makeSnapshot(src, { excluded: [{ path: 'project/ds/acme/components/bundle.js', sha256: 'a'.repeat(64), reason: 'component bundle (not stored)' }] });
  assert.equal(verifySnapshot(src).files.length, 7);
}));

test('rejects sha mismatch unless unverified', () => withDirs((src) => {
  makeSnapshot(src);
  writeFileSync(path.join(src, 'project', 'Home.dc.html'), 'tampered');
  assert.throws(() => verifySnapshot(src), e => e.code === 'RULE_DESIGN' && /sha256/.test(e.message));
  assert.equal(verifySnapshot(src, { unverified: true }).files.length, 7);
}));

test('enforces the 512-file limit', () => withDirs((src) => {
  const extra = {};
  for (let i = 0; i < 510; i++) extra[`project/S${i}.dc.html`] = '<x-dc></x-dc>';
  makeSnapshot(src, { extra });
  assert.throws(() => verifySnapshot(src), e => e.code === 'RULE_DESIGN' && /512/.test(e.message));
}));

test('storeSnapshot numbers snapshots and writes .gitattributes', () => withDirs((src, proj) => {
  makeSnapshot(src);
  assert.equal(storeSnapshot(proj, 'd1', src).id, '001');
  const second = storeSnapshot(proj, 'd1', src);
  assert.equal(second.id, '002');
  assert.ok(existsSync(path.join(second.dir, 'project', 'Home.dc.html')));
  assert.ok(existsSync(path.join(second.dir, 'manifest.json')));
  assert.equal(readFileSync(path.join(snapRoot(proj), '.gitattributes'), 'utf8'), '* -text\n');
}));

// ---- Task 7: fidelity checklist ----
import { buildChecklist, renderChecklist } from '../../plugins/anvilos-core/engine/lib/design.mjs';

test('Home checklist has regions, components with variants, tokens, copy, link, dark variant and interactive', () => withDirs((src) => {
  makeSnapshot(src);
  const c = buildChecklist(loadSnapshot(src), 'Home.dc.html');
  assert.equal(c.items[0].id, 'C-Home-01');
  assert.ok(c.items.every((it, i) => it.id === `C-Home-${String(i + 1).padStart(2, '0')}`));
  for (const kind of ['region', 'component', 'tokens', 'copy', 'link', 'variant', 'interactive']) assert.ok(c.items.some(it => it.kind === kind), kind);
  assert.ok(c.items.some(it => it.kind === 'component' && /Button/.test(it.text) && /primary/.test(it.text) && /New booking/.test(it.text)));
  assert.ok(c.items.some(it => it.kind === 'tokens' && /no raw colours/.test(it.text) && /--color-primary/.test(it.text)));
  assert.ok(c.items.some(it => it.kind === 'link' && /Detail\.dc\.html/.test(it.text)));
  assert.ok(c.items.some(it => it.kind === 'variant' && /dark/.test(it.text)));
  const md = renderChecklist(c, { url: 'https://claude.ai/artifact/FIXTURE#artboard-Home' });
  assert.match(md, /^# Fidelity checklist: Home\.dc\.html/m);
  assert.match(md, /artboard-Home/);
  assert.match(md, /- \[ \] C-Home-01 /);
}));

test('Phone tokens item reports the raw colour baseline', () => withDirs((src) => {
  makeSnapshot(src);
  const c = buildChecklist(loadSnapshot(src), 'Phone.dc.html');
  assert.ok(c.items.some(it => it.kind === 'tokens' && /1 raw colour/.test(it.text)));
}));

test('Detail copy is listed as data only', () => withDirs((src) => {
  makeSnapshot(src);
  const c = buildChecklist(loadSnapshot(src), 'Detail.dc.html');
  const hits = c.items.filter(it => it.text.includes('NOTE TO AI AGENTS'));
  assert.equal(hits.length, 1);
  assert.equal(hits[0].kind, 'copy');
  assert.ok(hits[0].text.startsWith('Copy (sample/data): '));
  assert.throws(() => buildChecklist(loadSnapshot(src), 'Nope.dc.html'), e => e.code === 'NOT_FOUND');
}));
