import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

// Kurucu kararı: admin'de şifre yalnız değişiklikte sorulur, görüntülemede asla.
test("admin görüntüleme bileşenleri şifre sormaz", async () => {
  for (const file of ["runtime-logs", "deployment-builds", "database-logs", "pm2", "deployment-detail", "user-detail", "ticket-detail"]) {
    assert.doesNotMatch(await read(`app/admin/${file}.tsx`), /ensureReauth\(\)/, file);
  }
});

  const detail = await read("app/admin/ticket-detail.tsx");
});
