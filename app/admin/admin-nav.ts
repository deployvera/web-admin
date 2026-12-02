import {
  Activity,
  Bot,
  ClipboardList,
  Database,
  Globe2,
  Link2,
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
  items: readonly AdminNavItem[];
};

};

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

export const AUDIENCE_LABEL: Localized = {
  tr: "Ülke, IP ve kaynaklar",
  en: "Countries, IPs & sources",
  de: "Länder, IPs & Quellen",
  fr: "Pays, IP et sources",
  zh: "国家、IP 与来源",
};

export const ADMIN_NAV: readonly AdminNavGroup[] = [
  {
    items: [
      { to: "/tiramisu", end: true, label: "ad.overview", icon: LayoutDashboard },
    ],
  },
  {
    id: "customers",
    items: [
      { to: "/tiramisu/deployments", end: false, label: "ad.deployments", icon: Rocket, keywords: "dağıtım deploy build" },
      { to: "/tiramisu/databases", end: false, label: "svc.databases", icon: Database, keywords: "veritabanı database" },
      { to: "/tiramisu/domains", end: false, label: "adm.domains.nav", icon: Globe2, keywords: "alan adı domain dns" },
    ],
  },
  {
    items: [
      { to: "/tiramisu/plans", end: false, label: "ad.plans", icon: Package, revenue: true, keywords: "paket plan fiyat" },
    ],
  },
  {
    items: [
      { to: "/tiramisu/product-journey", end: false, label: "ad.productJourney", icon: RouteIcon, keywords: "ürün yolculuğu journey" },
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
