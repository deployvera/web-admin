import test from "node:test";
import assert from "node:assert/strict";
import { mapScale } from "../../app/admin/map-sizing.ts";

test("mapScale is px per viewBox unit", () => {
  assert.equal(mapScale(390, 1000), 0.39);
  assert.equal(mapScale(0, 1000), 1);
});

import { clampView, zoomAt, panBy, IDENTITY_VIEW } from "../../app/admin/map-sizing.ts";
test("zoom keeps the anchor point fixed, clamps scale 1..10 and pan to bounds", () => {
  const v = zoomAt(IDENTITY_VIEW, 2, 500, 250, 1000, 500);
  assert.equal(v.k, 2);
  assert.equal(500 * v.k + v.tx, 500); // anchor stays under the cursor
  assert.equal(zoomAt(IDENTITY_VIEW, 0.1, 10, 10, 1000, 500).k, 1);
  assert.equal(zoomAt({ k: 9, tx: -100, ty: -50 }, 5, 10, 10, 1000, 500).k, 10);
  const p = panBy({ k: 2, tx: -10, ty: -10 }, 9999, 9999, 1000, 500);
  assert.deepEqual([p.tx, p.ty], [0, 0]);
  const q = panBy({ k: 2, tx: -10, ty: -10 }, -9999, -9999, 1000, 500);
  assert.deepEqual([q.tx, q.ty], [-1000, -500]);
  assert.deepEqual(clampView({ k: 1, tx: 50, ty: -50 }, 1000, 500), { k: 1, tx: 0, ty: 0 });
});
