import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('admin veritabanı bağlantısı işleme özel onay kanıtı ister (genel onay yetmez)', () => {
  const client = read('../../app/api/client.ts');
  assert.match(client, /managedDatabaseSession: \(id: string\) => intent\("POST", `\/admin\/managed-databases\/\$\{encodeURIComponent\(id\)\}\/session`\)/);
  const component = read('../../app/admin/database-connect.tsx');
  assert.match(component, /ensureReauth\(adminActionIntent\.managedDatabaseSession\(id\)\)/);
  assert.match(client, /adminManagedDatabaseSession:[\s\S]*?reauth: true/);
});
