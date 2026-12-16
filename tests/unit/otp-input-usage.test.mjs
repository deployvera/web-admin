import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// 6 haneli kod soran her form aynı kutulu girişi kullanmalı.
const FORMS = [
  'app/auth/verify-otp.tsx',
  'app/auth/mfa-step.tsx',
  'app/admin/admin-layout.tsx',
  'app/admin/use-reauth.tsx',
  'app/clientarea/admin-unlock-dialog.tsx',
  'app/clientarea/settings/mfa-card.tsx',
  'app/clientarea/databases/database-reauth.tsx',
];

for (const file of FORMS) {
  test(`${file} uses the boxed OtpInput`, () => {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
    assert.match(source, /import OtpInput\b[^;]*from "[./]*(auth\/)?otp-input"/);
    assert.match(source, /<OtpInput\b/);
  });
}
