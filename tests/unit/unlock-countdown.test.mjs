import assert from 'node:assert/strict';
import test from 'node:test';
import { unlockCountdownLabel, unlockCountdownTickMs } from '../../app/admin/unlock-countdown.ts';

test('shows minutes while more than a minute is left', () => {
  assert.equal(unlockCountdownLabel(30 * 60_000), '30 dk');
  assert.equal(unlockCountdownLabel(61_000), '2 dk');
  assert.equal(unlockCountdownLabel(60_000), '1 dk');
});

test('counts seconds in the last minute so it never looks frozen', () => {
  assert.equal(unlockCountdownLabel(59_400), '60 sn');
  assert.equal(unlockCountdownLabel(42_100), '43 sn');
  assert.equal(unlockCountdownLabel(1), '1 sn');
});

test('shows 0 dk once the unlock is over', () => {
  assert.equal(unlockCountdownLabel(0), '0 dk');
  assert.equal(unlockCountdownLabel(-5), '0 dk');
  assert.equal(unlockCountdownLabel(Number.NaN), '0 dk');
});

test('refreshes every second only in the last minute', () => {
  assert.equal(unlockCountdownTickMs(10 * 60_000), 5_000);
  assert.equal(unlockCountdownTickMs(59_999), 1_000);
  assert.equal(unlockCountdownTickMs(0), 5_000);
});
