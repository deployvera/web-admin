import assert from "node:assert/strict";
import test from "node:test";
import { giftDuration } from "../../app/admin/gift-duration.ts";

test("months accept 1-36 whole numbers", () => {
  assert.deepEqual(giftDuration("MONTHS", "18"), { duration: "MONTHS", amount: 18 });
  assert.deepEqual(giftDuration("MONTHS", 36), { duration: "MONTHS", amount: 36 });
  for (const bad of ["0", "37", "1.5", "", "abc"]) assert.equal(giftDuration("MONTHS", bad), null, bad);
});

test("years accept 1-3 whole numbers", () => {
  assert.deepEqual(giftDuration("YEARS", "3"), { duration: "YEARS", amount: 3 });
  for (const bad of ["0", "4", "2.5"]) assert.equal(giftDuration("YEARS", bad), null, bad);
});

test("lifetime sends no amount", () => {
  assert.deepEqual(giftDuration("LIFETIME", ""), { duration: "LIFETIME" });
});
