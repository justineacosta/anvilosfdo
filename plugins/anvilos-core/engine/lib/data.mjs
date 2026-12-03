// Loads engine/data/*.json once per process.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const cache = new Map();

export function loadData(name) {
  if (!cache.has(name)) cache.set(name, JSON.parse(readFileSync(path.join(DATA_DIR, `${name}.json`), 'utf8')));
  return cache.get(name);
}

export function dataDir() { return DATA_DIR; }
