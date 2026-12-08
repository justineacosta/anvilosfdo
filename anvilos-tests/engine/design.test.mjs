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
