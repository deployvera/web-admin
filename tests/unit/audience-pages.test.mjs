import assert from "node:assert/strict";
import test from "node:test";
import { PAGE_GROUP_ORDER, otherPagesNote, pageGroupLabel, visitorPathsView } from "../../app/admin/audience-pages.ts";

test("every page group the API can return has a Turkish label; unknown groups fall back to the raw key", () => {
  for (const group of ["home", "signup", "pricing", "blog", "docs", "guides", "company", "legal", "account", "email_links"]) {
    assert.ok(PAGE_GROUP_ORDER.includes(group), group);
    const label = pageGroupLabel(group);
    assert.ok(label.length > 0 && label !== group, `${group} → ${label}`);
  }
  assert.equal(pageGroupLabel("brand_new_group"), "brand_new_group");
  assert.equal(pageGroupLabel(undefined), "Diğer");
  assert.equal(new Set(PAGE_GROUP_ORDER).size, PAGE_GROUP_ORDER.length);
});

test("the unlisted-address note says how many IPs hit addresses that are not real pages, and stays quiet when there are none", () => {
  assert.equal(otherPagesNote(undefined), null);
  assert.equal(otherPagesNote({ paths: 0, visitor_ips: 0, unregistered_ips: 0 }), null);
  assert.equal(
    otherPagesNote({ paths: 1204, visitor_ips: 987, unregistered_ips: 950 }),
    "Listede olmayan 1.204 adres (404 ve tarayıcı botları) · 950 kayıtsız IP bunlara istek attı; tabloya alınmadı.",
  );
});

test("a visitor row shows only real pages, counts the rest, and never falls back to a junk landing path", () => {
  assert.deepEqual(visitorPathsView({ visited_paths: ["/", "/pricing"], landing_path: "/", other_path_count: 0 }), { paths: ["/", "/pricing"], hiddenCount: 0 });
  assert.deepEqual(visitorPathsView({ visited_paths: ["/", "/blog/x", "/a", "/b", "/c", "/d", "/e"], landing_path: "/", other_path_count: 0 }), { paths: ["/", "/blog/x", "/a", "/b", "/c", "/d"], hiddenCount: 0 });
  assert.deepEqual(visitorPathsView({ visited_paths: ["/login"], landing_path: "/login", other_path_count: 14 }), { paths: ["/login"], hiddenCount: 14 });
  // Yalnız bilinmeyen adres gezen ziyaretçi (tarayıcı botu): yol yok, sayı var; landing_path (muhtemelen 404) gösterilmez.
  assert.deepEqual(visitorPathsView({ visited_paths: [], landing_path: "/.env", other_path_count: 15 }), { paths: [], hiddenCount: 15 });
  // Eski API (yeni alanlar yok): önceki davranış korunur.
  assert.deepEqual(visitorPathsView({ visited_paths: [], landing_path: "/" }), { paths: ["/"], hiddenCount: 0 });
  assert.deepEqual(visitorPathsView({ visited_paths: ["/a"], landing_path: "/" }), { paths: ["/a"], hiddenCount: 0 });
});
