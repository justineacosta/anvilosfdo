import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { REPO_ROOT, makeDir, cleanup } from './helpers/fixture.mjs';
import { buildUsagePage } from '../scripts/build-usage-page.mjs';
import { renderCatalog, currentCatalog, applyCatalog, CATALOG_START, CATALOG_END } from '../scripts/build-usage-catalog.mjs';

const guide = readFileSync(path.join(REPO_ROOT, 'docs/anvilos/USAGE-GUIDE.md'), 'utf8');
const version = JSON.parse(readFileSync(path.join(REPO_ROOT, '.claude-plugin/marketplace.json'), 'utf8')).metadata.version;

test('usage page: one nav link per guide section, a Copy button per code block, no placeholders left', () => {
  const { html, sections } = buildUsagePage();
  let inFence = false;
  const h2 = guide.split(/\r?\n/).filter(l => { if (/^\s*```/.test(l)) inFence = !inFence; return !inFence && /^## /.test(l); }).length;
  assert.equal(sections, h2);
  assert.equal((html.match(/<nav class="toc"[\s\S]*?<\/nav>/)[0].match(/<a /g) || []).length, h2);
  const fences = guide.split(/\r?\n/).filter(l => /^\s*```/.test(l)).length / 2; // indented fences inside list items count too
  assert.equal((html.match(/class="copy"/g) || []).length, fences);
  assert.doesNotMatch(html, /<!--(NAV|CONTENT)-->|\{\{[A-Z_]+\}\}/);
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<meta name="claude:search" content="[^"]{40,}">/);
});

test('usage page: version and walkthrough date come from the repo, relative links point at GitHub', () => {
  const { html } = buildUsagePage();
  assert.ok(html.includes(`Version ${version}`), 'version from marketplace.json');
  const date = /\*\*was actually run\*\* on (\d{4}-\d{2}-\d{2})/.exec(guide)[1];
  assert.ok(html.includes(`walkthrough verified on ${date}`), 'walkthrough date from the guide');
  assert.match(html, /href="https:\/\/github\.com\/justineacosta\/anvilosfdo\/blob\/main\/docs\/anvilos\//);
  assert.doesNotMatch(html, /href="\.\.?\//, 'no relative links left (they would break on claude.ai)');
});

test('usage guide catalog appendix is current with the capability registry', () => {
  assert.equal(currentCatalog(guide), renderCatalog(), 'run: npm run docs:catalog');
  const { html } = buildUsagePage();
  assert.doesNotMatch(html, /anvilos:catalog|&lt;!--/, 'generator markers must not appear on the page');
});

test('catalog generator refuses a guide without markers, and replaces only the marked region', () => {
  assert.throws(() => currentCatalog('# no markers'), /markers not found/);
  const doc = `intro\n${CATALOG_START}\nold\n${CATALOG_END}\noutro\n`;
  const next = applyCatalog(doc, 'NEW');
  assert.ok(next.startsWith('intro\n') && next.endsWith(`${CATALOG_END}\noutro\n`));
  assert.equal(currentCatalog(next), 'NEW');
});

test('usage page CLI writes to --out and refuses to overwrite without --force', () => {
  const dir = makeDir();
  try {
    const cli = path.join(REPO_ROOT, 'scripts/build-usage-page.mjs');
    const first = spawnSync(process.execPath, [cli, '--out', dir], { encoding: 'utf8' });
    assert.equal(first.status, 0, first.stderr);
    assert.ok(existsSync(path.join(dir, 'index.html')));
    const again = spawnSync(process.execPath, [cli, '--out', dir], { encoding: 'utf8' });
    assert.equal(again.status, 1);
    assert.match(again.stderr, /exists; pass --force/);
    const forced = spawnSync(process.execPath, [cli, '--out', dir, '--force'], { encoding: 'utf8' });
    assert.equal(forced.status, 0, forced.stderr);
  } finally { cleanup(dir); }
});
