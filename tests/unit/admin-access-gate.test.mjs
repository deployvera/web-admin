import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

test('server answers 404 to everyone except an admin session on the admin path', () => {
  const root = read('app/root.tsx');
  assert.match(root, /pathname\.startsWith\("\/tiramisu\/"\)\) && sessionUser\?\.role !== "admin"/);
  assert.doesNotMatch(root, /startsWith\("\/tiramisu\/"\)\) && !sessionUser\)/);
});

test('admin layout shows not-found before any API call unless the session is an admin', () => {
  const layout = read('app/admin/admin-layout.tsx');
  const gate = layout.indexOf('readSessionHint()?.role !== "admin"');
  assert.ok(gate > 0, 'role check present');
  assert.ok(gate < layout.indexOf('api.adminSession()'), 'role check runs before the first admin API call');
});
