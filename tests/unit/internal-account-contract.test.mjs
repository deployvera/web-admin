// Workspace geçici hesap sözleşmesi: panel sınırları ve oturum kopma nedenleri API ile uyumlu.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("temporary account form limits match the API (username 32, name 100)", () => {
  const src = read("app/admin/temporary-accounts.tsx");
  assert.match(src, /setUsername\(e\.target\.value\)[^>]*maxLength=\{32\}/);
  assert.match(src, /setName\(e\.target\.value\)[^>]*maxLength=\{100\}/);
});

test("refresh account codes reach the login screen as account messages", () => {
  const auth = read("app/api/auth.tsx");
  assert.match(auth, /"ACCOUNT_DISABLED" \? "account-disabled"/);
  assert.match(auth, /"ACCOUNT_EXPIRED" \? "account-expired"/);
  const login = read("app/auth/login.tsx");
  assert.match(login, /"account-disabled"\s*\?\s*\("err\.accountDisabled"/);
  assert.match(login, /"account-expired"\s*\?\s*\("err\.accountExpired"/);
});
