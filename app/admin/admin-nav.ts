import {
  Activity,
  Bot,
  ClipboardList,
  Database,
  Globe2,
  Link2,
  Network,
  LayoutDashboard,
  LifeBuoy,
  LogIn,
  Mail,
  MailWarning,
  ShieldAlert,
  Package,
  Receipt,
  Rocket,
  Server,
  UserCog,
  Cpu,
  Smartphone,
  TrendingUp,
  Route as RouteIcon,
  Users,
  UserCheck,
  MousePointerClick,
} from "lucide-react";
import type { TranslationKey } from "../i18n/translations";
import { EMAILS_NAV_LABEL } from "./email-delivery";
import { ABUSE_NAV_LABEL } from "./abuse-signals";
import { ACTIVE_NAV_LABEL } from "./active-customers";
import { VEYRA_NAV_LABEL } from "./veyra";
import { isInternalBlockedPath } from "../lib/internal-access";

/**
 * Yönetim menüsünün tek kaynağı. Kenar çubuğu, komut paleti ve üst çubuktaki
 * ekmek kırıntısı aynı listeden beslenir; yeni sayfa eklenince yalnız burası değişir.
 */

type Localized = { tr: string; en: string; de: string; fr: string; zh: string };

export type AdminNavItem = {
  to: string;
  /** `to` ile tam eşleşme gerekir (genel bakış). */
  end: boolean;
  label: TranslationKey | Localized;
  icon: typeof Users;
  /** Fatura/paket gibi gelir sayfaları Internal modunda gizlenir. */
  revenue?: boolean;
  /** Yalnız Internal kurulumunda görünür; diğer derlemelerde menüde ve paletle yoktur. */
  internalOnly?: boolean;
  /** Kenar çubuğunda canlı sayı rozeti; değer `pending-tickets.ts` verisinden gelir. */
  badge?: "pendingTickets" | "abuseQuarantine";
  keywords?: string;
};

export type AdminNavGroup = {
  id: string;
  title: Localized;
  /** Kenar çubuğunda kapalı gelir; açık/kapalı tercihi tarayıcıda saklanır. */
  collapsible?: boolean;
  items: readonly AdminNavItem[];
};

/** Sözlükte anahtarı olmayan menü metinleri. */
export const ACCOUNTS_LABEL: Localized = {
  tr: "Hesaplar",
  en: "Accounts",
  de: "Konten",
  fr: "Comptes",
  zh: "账户",
};

export const PUBLIC_APPS_LABEL: Localized = {
  tr: "Dış ağa açık uygulamalar",
  en: "Apps open to the external network",
  de: "Für das externe Netz geöffnete Apps",
  fr: "Applications ouvertes au réseau externe",
  zh: "对外网开放的应用",
};

export const ADOPT_LABEL: Localized = {
  tr: "Mevcut kaynakları bağla",
  en: "Link existing resources",
  de: "Bestehende Ressourcen verknüpfen",
  fr: "Lier des ressources existantes",
  zh: "关联现有资源",
};

export const PM2_LABEL: Localized = {
  tr: "PM2 servisleri",
  en: "PM2 services",
  de: "PM2-Dienste",
  fr: "Services PM2",
  zh: "PM2 服务",
};

export const ACCESS_LABEL: Localized = {
  tr: "Erişim haritası",
  en: "Access map",
  de: "Zugriffskarte",
  fr: "Carte des accès",
  zh: "访问地图",
};

export const AUDIENCE_LABEL: Localized = {
  tr: "Ülke, IP ve kaynaklar",
  en: "Countries, IPs & sources",
  de: "Länder, IPs & Quellen",
  fr: "Pays, IP et sources",
  zh: "国家、IP 与来源",
};

export const STATS_LABEL: Localized = {
  tr: "Ayrıntılı istatistikler",
  en: "Detailed statistics",
  de: "Detaillierte Statistiken",
  fr: "Statistiques détaillées",
  zh: "详细统计",
};

/**
 * Günlük iş (Bugün) ve ara sıra açılan sayfalar kenar çubuğunda; analiz ve güvenlik ayrıntısı
 * sayfaları kapalı gelen "Gelişmiş" grubunda (komut paletinde her zaman var).
 */
export const ADMIN_NAV: readonly AdminNavGroup[] = [
  {
    id: "today",
    title: { tr: "Bugün", en: "Today", de: "Heute", fr: "Aujourd’hui", zh: "今日" },
    items: [
      { to: "/tiramisu", end: true, label: "ad.overview", icon: LayoutDashboard },
      { to: "/tiramisu/tickets", end: false, label: "ad.tickets", icon: LifeBuoy, badge: "pendingTickets", keywords: "destek talepleri tickets" },
      { to: "/tiramisu/abuse-signals", end: false, label: ABUSE_NAV_LABEL, icon: ShieldAlert, badge: "abuseQuarantine", keywords: "kötüye kullanım abuse karantina quarantine kötü niyet ele geçirilme allowlist fraud" },
      { to: "/tiramisu/invoices", end: false, label: "ad.invoices", icon: Receipt, revenue: true, keywords: "fatura invoices havale iban ödeme onay sandbox" },
    ],
  },
  {
    id: "customers",
    title: { tr: "Müşteriler", en: "Customers", de: "Kunden", fr: "Clients", zh: "客户" },
    items: [
      { to: "/tiramisu/users", end: false, label: "ad.users", icon: Users, keywords: "kullanıcı müşteri e-posta users email projeler detay" },
      { to: "/tiramisu/deployments", end: false, label: "ad.deployments", icon: Rocket, keywords: "dağıtım deploy build" },
      { to: "/tiramisu/services", end: false, label: "ad.servicesTitle", icon: Server, keywords: "hizmet services" },
      { to: "/tiramisu/databases", end: false, label: "svc.databases", icon: Database, keywords: "veritabanı database" },
      { to: "/tiramisu/domains", end: false, label: "adm.domains.nav", icon: Globe2, keywords: "alan adı domain dns" },
    ],
  },
  {
    id: "system",
    title: { tr: "Sistem", en: "System", de: "System", fr: "Système", zh: "系统" },
    items: [
      { to: "/tiramisu/resource-usage", end: false, label: "ru.title", icon: Activity, keywords: "cpu ram disk kaynak sunucu sağlık yük" },
      { to: "/tiramisu/emails", end: false, label: EMAILS_NAV_LABEL, icon: MailWarning, keywords: "e-posta mail giden başarısız hata smtp ses bounce emails delivery" },
      { to: "/tiramisu/audit", end: false, label: "ad.audit", icon: ClipboardList, keywords: "denetim audit" },
      { to: "/tiramisu/plans", end: false, label: "ad.plans", icon: Package, revenue: true, keywords: "paket plan fiyat" },
      { to: "/tiramisu/newsletter", end: false, label: "ad.newsletter", icon: Mail, keywords: "bülten newsletter" },
      { to: "/tiramisu/veyra", end: false, label: VEYRA_NAV_LABEL, icon: Bot, keywords: "veyra asistan assistant ai yapay zeka sor" },
      { to: "/tiramisu/temporary-accounts", end: false, label: ACCOUNTS_LABEL, icon: UserCog, internalOnly: true, keywords: "hesaplar hesap kullanıcı geçici şifre süre rol yönetici accounts users temporary password expiry role admin stajyer" },
      { to: "/tiramisu/pm2", end: false, label: PM2_LABEL, icon: Cpu, internalOnly: true, keywords: "pm2 servis process restart log" },
      { to: "/tiramisu/adopt", end: false, label: ADOPT_LABEL, icon: Link2, internalOnly: true, keywords: "bağla mevcut kaynak n8n glitchtip uptime kuma adopt link existing" },
      { to: "/tiramisu/public-apps", end: false, label: PUBLIC_APPS_LABEL, icon: Globe2, internalOnly: true, keywords: "dış ağ internet açık uygulama yayın alan adı public external exposure app.example.com" },
      { to: "/tiramisu/access", end: false, label: ACCESS_LABEL, icon: Network, internalOnly: true, keywords: "erişim haritası istatistik kim hangi proje ip vpn lan trafik access map statistics traffic who reached" },
      { to: "/tiramisu/mobile-devices", end: false, label: "ad.mobileDevices", icon: Smartphone, keywords: "telefon mobil cihaz eşle" },
    ],
  },
  {
    id: "advanced",
    title: { tr: "Gelişmiş", en: "Advanced", de: "Erweitert", fr: "Avancé", zh: "高级" },
    collapsible: true,
    items: [
      { to: "/tiramisu/stats", end: false, label: STATS_LABEL, icon: TrendingUp, keywords: "istatistik satış analitik gelir sales dağılım son hareketler yorum faturalama döngüsü cron" },
      { to: "/tiramisu/active-customers", end: false, label: ACTIVE_NAV_LABEL, icon: UserCheck, revenue: true, keywords: "aktif müşteri ücretli plana geçiş upsell active customers conversion lead" },
      { to: "/tiramisu/visitors", end: false, label: { tr: "Ziyaretçiler", en: "Visitors", de: "Besucher", fr: "Visiteurs", zh: "访客" }, icon: MousePointerClick, keywords: "ziyaretçi davranış ısı haritası tıklama huni funnel heatmap scroll süre" },
      { to: "/tiramisu/audience", end: false, label: AUDIENCE_LABEL, icon: Globe2, keywords: "ülke şehir ip trafik kaynak nereden geldi ziyaretçi harita dil çince" },
      { to: "/tiramisu/product-journey", end: false, label: "ad.productJourney", icon: RouteIcon, keywords: "ürün yolculuğu journey" },
      { to: "/tiramisu/logins", end: false, label: "ad.logins", icon: LogIn, keywords: "giriş kayıtları logins ip" },
    ],
  },
];

export function visibleAdminNav(internalMode: boolean) {
  return ADMIN_NAV.map((group) => ({
    ...group,
    items: internalMode
      ? group.items.filter((item) => !item.revenue && !isInternalBlockedPath(item.to))
      : group.items.filter((item) => !item.internalOnly),
  })).filter((group) => group.items.length > 0);
}

/** Yol → grup/sayfa; ekmek kırıntısı ve üst çubuk başlığı için. */
export function findAdminNav(pathname: string) {
  const clean = pathname.replace(/\/+$/, "") || "/tiramisu";
  let best: { group: AdminNavGroup; item: AdminNavItem } | null = null;
  for (const group of ADMIN_NAV) {
    for (const item of group.items) {
      const match = item.end ? clean === item.to : clean === item.to || clean.startsWith(`${item.to}/`);
      if (match && (!best || item.to.length > best.item.to.length)) best = { group, item };
    }
  }
  return best;
}

export const navLabel = (
  item: AdminNavItem,
  t: (key: TranslationKey) => string,
  pick: (value: Localized) => string,
) => (typeof item.label === "string" ? t(item.label) : pick(item.label));
