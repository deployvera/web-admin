// "Kayıtsız Ziyaretçilerin Gezdiği Sayfalar": API yalnız panelin gerçek herkese açık sayfalarını (site_page_group, db/206)
// listeler; bot taramaları ve 404 adresleri tabloya girmez, tek satırlık özetle sayılır. Gruplar API'den anahtar olarak gelir.

export const PAGE_GROUP_ORDER = ["home", "signup", "pricing", "blog", "docs", "guides", "company", "legal", "account", "email_links"] as const;

const PAGE_GROUP_LABELS: Record<string, string> = {
  home: "Ana sayfa",
  signup: "Kayıt ve giriş",
  pricing: "Fiyatlar ve ürünler",
  blog: "Blog",
  docs: "Dokümantasyon",
  guides: "Karşılaştırma ve rehber sayfaları",
  company: "Şirket, güven ve araçlar",
  legal: "Sözleşmeler",
  account: "Müşteri paneli ve ajan girişi",
  email_links: "E-posta bağlantıları",
};

export function pageGroupLabel(group: string | null | undefined): string {
  if (!group) return "Diğer";
  return PAGE_GROUP_LABELS[group] ?? group;
}

export type OtherPages = { paths: number; visitor_ips: number; unregistered_ips: number };

/** Listede olmayan adreslerin özeti; yoksa null. Yeni bir gerçek sayfa listeye eklenmediyse bu sayının artışından fark edilir. */
export function otherPagesNote(other: OtherPages | null | undefined): string | null {
  if (!other || other.paths <= 0) return null;
  const count = (value: number) => value.toLocaleString("tr-TR");
  return `Listede olmayan ${count(other.paths)} adres (404 ve tarayıcı botları) · ${count(other.unregistered_ips)} kayıtsız IP bunlara istek attı; tabloya alınmadı.`;
}

const VISITOR_PATH_LIMIT = 6;

type VisitorPaths = { visited_paths?: string[] | null; landing_path?: string | null; other_path_count?: number | null };

/**
 * Ziyaretçi satırında gösterilecek sayfalar. API yeni alanı (other_path_count) gönderiyorsa yalnız gerçek sayfalar gelir;
 * hiç gerçek sayfası olmayan ziyaretçi için (bot) landing_path'e dönülmez, çünkü o da tanınmayan bir adres olabilir.
 */
export function visitorPathsView(visitor: VisitorPaths): { paths: string[]; hiddenCount: number } {
  const hiddenCount = Math.max(0, Number(visitor.other_path_count ?? 0));
  const visited = visitor.visited_paths ?? [];
  if (visited.length > 0) return { paths: visited.slice(0, VISITOR_PATH_LIMIT), hiddenCount };
  if (visitor.other_path_count != null) return { paths: [], hiddenCount };
  return { paths: visitor.landing_path ? [visitor.landing_path] : [], hiddenCount: 0 };
}
