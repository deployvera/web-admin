import assert from 'node:assert/strict';
import test from 'node:test';
import { revenueAmount, revenueParts, sumRevenue } from '../../app/admin/net-revenue.ts';

test('net revenue removes VAT and the estimated Paddle fee (the first real sale)', () => {
  const part = revenueParts({ paid_total: '26.10', tax_total: '4.35', fee_estimate: '1.81' });
  assert.deepEqual(part, { gross: 26.1, tax: 4.35, fee: 1.81, net: 19.94 });
});

test('older API without the new fields shows gross as net instead of failing', () => {
  const part = revenueParts({ paid_total: '29.00' });
  assert.equal(part.net, 29);
  assert.equal(revenueAmount({ paid_total: '29.00' }, 'gross'), 29);
});

test('basis picks the amount and net never goes negative', () => {
  const row = { paid_total: '1.00', tax_total: '0.17', fee_estimate: '5.00' };
  assert.equal(revenueAmount(row, 'gross'), 1);
  assert.equal(revenueAmount(row, 'net'), 0);
});

test('sums rows without floating point drift', () => {
  const total = sumRevenue([
    { paid_total: '26.10', tax_total: '4.35', fee_estimate: '1.81' },
    { paid_total: '29.00', tax_total: '4.83', fee_estimate: '1.95' },
  ]);
  assert.deepEqual(total, { gross: 55.1, tax: 9.18, fee: 3.76, net: 42.16 });
});

test('current month payout is Paddle\'s own net and falls back to null when any invoice is not linked', async () => {
  const { currentMonthPayout } = await import('../../app/admin/net-revenue.ts');
  const now = new Date('2026-12-08T10:00:00Z');
  const linked = [{ month: '2026-12-01T00:00:00Z', payout_currency: 'USD', payout_earnings: '19.95' }];
  assert.deepEqual(currentMonthPayout(linked, now), { currency: 'USD', amount: 19.95 });
  assert.equal(currentMonthPayout([{ month: '2026-12-01T00:00:00Z', payout_currency: null, payout_earnings: null }], now), null);
  assert.equal(currentMonthPayout([{ month: '2026-11-01T00:00:00Z', payout_currency: 'USD', payout_earnings: '5' }], now), null);
});
