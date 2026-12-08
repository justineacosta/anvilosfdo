// Test helpers for the Claude Design handoff: build snapshot folders from the synthetic fixture.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { REPO_ROOT } from './fixture.mjs';

export const FIXTURE = path.join(REPO_ROOT, 'anvilos-tests', 'fixtures', 'claude-design');

function walk(dir, base = dir, out = {}) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out);
    else out[path.relative(base, p).split(path.sep).join('/')] = readFileSync(p, 'utf8');
  }
  return out;
}

/** The fixture as { 'project/Home.dc.html': '<html…', … } (LF line endings). */
export function fixtureFiles() {
  const files = walk(FIXTURE);
  for (const k of Object.keys(files)) files[k] = files[k].replace(/\r\n/g, '\n');
  return files;
}

export const sha256 = (text) => createHash('sha256').update(text).digest('hex');

/**
 * Write a snapshot folder: the fixture (optionally changed by mutate(files)), plus extra files, plus manifest.json.
 * opts.manifest(manifest) may edit the manifest before it is written (e.g. to inject bad paths).
 */
export function makeSnapshot(dir, { mutate, extra = {}, manifest: editManifest, excluded = [] } = {}) {
  const files = fixtureFiles();
  if (mutate) mutate(files);
  Object.assign(files, extra);
  for (const [rel, content] of Object.entries(files)) {
    if (content === null) { delete files[rel]; continue; }
    mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    writeFileSync(path.join(dir, rel), content);
  }
  const manifest = {
    source: { slug: 'fixture-slug', url: 'https://claude.ai/artifact/FIXTURE', version: 'v1', title: 'Acme Bookings' },
    takenAt: '2026-12-08T00:00:00Z',
    files: Object.entries(files).filter(([, c]) => c !== null).map(([p, c]) => ({ path: p, sha256: sha256(c), size: Buffer.byteLength(c) })),
    excluded,
  };
  if (editManifest) editManifest(manifest);
  writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  return dir;
}
