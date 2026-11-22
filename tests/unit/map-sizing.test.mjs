import test from "node:test";
import assert from "node:assert/strict";

test("mapScale is px per viewBox unit", () => {
  assert.equal(mapScale(390, 1000), 0.39);
  assert.equal(mapScale(0, 1000), 1);
});

});
