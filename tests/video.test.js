import test from 'node:test';
import assert from 'node:assert/strict';
import { frameAt } from '../chess-3d/video.js';

test('MP4 timeline keeps fractional frame timing accurate at every speed', () => {
  for (const delay of [1800, 900, 450, 300]) {
    for (let ply = 1; ply <= 500; ply++) {
      const frame = frameAt(ply, delay);
      assert.ok(Number.isInteger(frame));
      assert.ok(frame - frameAt(ply - 1, delay) >= 8);
      assert.ok(Math.abs(frame - (ply * delay * 30) / 1000) <= 0.5);
    }
  }
  assert.equal(frameAt(46, 450) + 60, 681);
  assert.equal(frameAt(4, 900) + 60, 168);
});
