import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three188';
import { piece } from '../chess-3d/pieces.js';
import { sets } from '../chess-3d/sets.js';

for (const [id, name] of Object.entries(sets)) {
  test(`${name} pieces fit their squares and can move independently`, () => {
    for (const color of ['w', 'b']) {
      for (const type of 'pnbrqk') {
        const model = piece({ type, color }, id);
        const copy = piece({ type, color }, id);
        const { min, max } = new Box3().setFromObject(model, true);
        assert.ok(Math.abs(min.y) < 1e-6 && max.y > 0.5);
        assert.ok(Math.min(min.x, min.z) > -0.5 && Math.max(max.x, max.z) < 0.5);
        model.position.x = 1;
        assert.equal(copy.position.x, 0);
        assert.equal(copy.children[0].geometry, model.children[0].geometry);
      }
    }
  });
}
