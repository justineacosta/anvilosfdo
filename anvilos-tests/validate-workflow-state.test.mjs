import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
test('workflow schema requires durable phase and approval fields',()=>{
 const schema=JSON.parse(readFileSync(path.join(root,'schemas/workflow-state.schema.json'),'utf8'));
 assert.equal(schema.properties.schemaVersion.const,1);
 assert.ok(schema.properties.phases.items.properties.approvalRequired);
 assert.ok(schema.properties.history);
});
test('marketplace sources stay within the repository',()=>{
 const m=JSON.parse(readFileSync(path.join(root,'.claude-plugin/marketplace.json'),'utf8'));
 assert.ok(m.plugins.length>=6);
 for(const p of m.plugins){assert.ok(p.source.startsWith('./plugins/'));assert.ok(!p.source.includes('..'));}
});
test('plugin names are unique',()=>{
 const m=JSON.parse(readFileSync(path.join(root,'.claude-plugin/marketplace.json'),'utf8'));
 const n=m.plugins.map(x=>x.name);assert.equal(new Set(n).size,n.length);
});
