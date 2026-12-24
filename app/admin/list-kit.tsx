import type { ReactNode } from "react";
import { Search } from "lucide-react";

/**
 * Yönetim liste sayfalarının ortak üst çubuğu: arama + 1-2 hızlı süzgeç.
 * Satırlar `ListCard` ile çizilir (tek birincil eylem + ⋯ menü); tablo yok.
 */
export type ListFilter<K extends string> = { key: K; label: string; count?: number };

export function ListToolbar<K extends string>({
  search,
  onSearch,
  placeholder,
  filters,
  active,
  onFilter,
  extra,
}: {
  search?: string;
  onSearch?: (value: string) => void;
  placeholder?: string;
  filters?: readonly ListFilter<K>[];
  active?: K;
  onFilter?: (key: K) => void;
  extra?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {onSearch && (
        <label className="relative min-w-[220px] flex-1">
          <Search size={15} aria-hidden="true" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-panel-muted" />
          <input
            type="search"
            aria-label={placeholder}
            placeholder={placeholder}
            value={search ?? ""}
            onChange={(event) => onSearch(event.target.value)}
            className="w-full rounded-xl border border-panel-border bg-panel-bg py-2 pl-10 pr-3 text-sm text-fg outline-none placeholder:text-fg-subtle focus:border-accent/60"
          />
        </label>
      )}
      {filters && onFilter && (
        <div className="flex flex-wrap gap-1.5" role="group">
          {filters.map((filter) => (
            <button
              key={filter.key}
              type="button"
              aria-pressed={active === filter.key}
              onClick={() => onFilter(filter.key)}
              className={`adm-btn ${active === filter.key ? "adm-btn-active" : ""}`}
            >
              {filter.label}
              {filter.count !== undefined && <span className="ml-1 text-panel-muted">{filter.count}</span>}
            </button>
          ))}
        </div>
      )}
      {extra}
    </div>
  );
}

/** Satırları sıkı dikey yığında tutar. */
export function ListRows({ children }: { children: ReactNode }) {
  return <div className="grid gap-2">{children}</div>;
}

/** Arama için küçük harfe indirgenmiş birleşik metin. */
export const matches = (query: string, ...fields: Array<string | null | undefined>) => {
  const needle = query.trim().toLowerCase();
  return !needle || fields.some((field) => field?.toLowerCase().includes(needle));
};

/** Liste sayfalarının ortak 5 dilli metinleri. */
export const listCopy = {
  reply: { tr: "Cevapla", en: "Reply", de: "Antworten", fr: "Répondre", zh: "回复" },
  open: { tr: "Aç", en: "Open", de: "Öffnen", fr: "Ouvrir", zh: "打开" },
  searchTickets: { tr: "Konu, müşteri veya no ara", en: "Search subject, customer or number", de: "Betreff, Kunde oder Nummer suchen", fr: "Rechercher sujet, client ou numéro", zh: "搜索主题、客户或编号" },
  searchServices: { tr: "Müşteri veya hizmet no ara", en: "Search customer or service ID", de: "Kunde oder Dienst-ID suchen", fr: "Rechercher un client ou un ID de service", zh: "搜索客户或服务编号" },
  searchInvoices: { tr: "Fatura no veya müşteri ara", en: "Search invoice number or customer", de: "Rechnungsnummer oder Kunde suchen", fr: "Rechercher n° de facture ou client", zh: "搜索发票号或客户" },
  mcp: { tr: "MCP geri bildirimi", en: "MCP feedback", de: "MCP-Feedback", fr: "Retour MCP", zh: "MCP 反馈" },
  active: { tr: "Aktif", en: "Active", de: "Aktiv", fr: "Actifs", zh: "进行中" },
  quiet: { tr: "Sessiz (7+ gün)", en: "Quiet (7+ days)", de: "Ruhig (7+ Tage)", fr: "Inactif (7+ jours)", zh: "静默（7天以上）" },
  pending: { tr: "Yanıt bekleyenler", en: "Awaiting reply", de: "Wartende", fr: "En attente", zh: "待回复" },
  noMatch: { tr: "Aramaya uyan kayıt yok.", en: "Nothing matches your search.", de: "Keine Treffer für die Suche.", fr: "Aucun résultat pour cette recherche.", zh: "没有符合搜索的记录。" },
  markPaid: { tr: "Ödendi olarak işaretle", en: "Mark paid", de: "Als bezahlt markieren", fr: "Marquer payée", zh: "标记已付款" },
  markUnpaid: { tr: "Ödenmedi olarak işaretle", en: "Mark unpaid", de: "Als unbezahlt markieren", fr: "Marquer impayée", zh: "标记未付款" },
  due: { tr: "Son tarih", en: "Due", de: "Fällig", fr: "Échéance", zh: "到期" },
  renews: { tr: "Yenileme", en: "Renews", de: "Verlängerung", fr: "Renouvellement", zh: "续订" },
  apps: { tr: "uygulama", en: "apps", de: "Apps", fr: "apps", zh: "应用" },
  lastActive: { tr: "Son aktif", en: "Last active", de: "Zuletzt aktiv", fr: "Dernière activité", zh: "最近活跃" },
  details: { tr: "Detaya git", en: "View details", de: "Details anzeigen", fr: "Afficher les détails", zh: "查看详情" },
};
