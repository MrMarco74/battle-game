// Das mitgelieferte Bild der Weltkarte muss zur Berechnung in app/welt.js passen. Sonst: node werkzeuge/relief.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { RELIEF, reliefPunkte } from '../app/welt.js';

test('Relief der Weltkarte ist auf dem Stand der Berechnung', () => {
  assert.ok(existsSync(new URL('../bilder/weltkarte.webp', import.meta.url)));
  assert.equal(createHash('sha256').update(reliefPunkte()).digest('hex').slice(0, 12), RELIEF.stand);
});
