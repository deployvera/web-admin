import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { ArrowLeft, ChevronDown, ChevronRight, LogOut, Lock, Menu, PanelLeftClose, PanelLeftOpen, Search, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { adminUnlockMillisRemaining, api, clearAdminSecurity, hasValidAdminReauth } from "../api/client";
import { forgetSession, readSessionHint } from "../api/session";
import { usePreferences } from "../i18n/context";
import { LanguageSelect, ThemeToggle } from "../components/preference-controls";
import { BRAND_NAME, LogoMark, LogoWordmark } from "../components/logo";
import { CommandPalette } from "./command-palette";
import { AdminQueueChip } from "./queue-chip";
import { findAdminNav, navLabel, visibleAdminNav, type AdminNavGroup, type AdminNavItem } from "./admin-nav";
import { pendingCopy, usePendingTickets } from "./pending-tickets";
import { abuseCopy } from "./abuse-signals";
import { usePendingAbuse } from "./pending-abuse";
import { unlockCountdownLabel, unlockCountdownTickMs } from "./unlock-countdown";

const COLLAPSE_KEY = "deployvera_admin_sidebar";
const ADVANCED_KEY = "deployvera_admin_advanced";

const copy = {
  search: { tr: "Ara", en: "Search", de: "Suchen", fr: "Rechercher", zh: "搜索" },
  openMenu: { tr: "Menüyü aç", en: "Open menu", de: "Menü öffnen", fr: "Ouvrir le menu", zh: "打开菜单" },
  closeMenu: { tr: "Menüyü kapat", en: "Close menu", de: "Menü schließen", fr: "Fermer le menu", zh: "关闭菜单" },
  collapse: { tr: "Kenar çubuğunu daralt", en: "Collapse sidebar", de: "Seitenleiste einklappen", fr: "Réduire la barre latérale", zh: "收起侧边栏" },
  expand: { tr: "Kenar çubuğunu genişlet", en: "Expand sidebar", de: "Seitenleiste ausklappen", fr: "Développer la barre latérale", zh: "展开侧边栏" },
  detail: { tr: "Detay", en: "Detail", de: "Details", fr: "Détail", zh: "详情" },
  unlocked: { tr: "Kilit açık", en: "Unlocked", de: "Entsperrt", fr: "Déverrouillé", zh: "已解锁" },
  reauthOk: { tr: "yeniden doğrulama etkin", en: "re-authentication active", de: "Neubestätigung aktiv", fr: "réauthentification active", zh: "重新验证有效" },
  account: { tr: "Hesap menüsü", en: "Account menu", de: "Kontomenü", fr: "Menu du compte", zh: "账户菜单" },
  breadcrumb: { tr: "Konum", en: "Breadcrumb", de: "Pfad", fr: "Fil d’Ariane", zh: "路径" },
  skip: { tr: "İçeriğe geç", en: "Skip to content", de: "Zum Inhalt", fr: "Aller au contenu", zh: "跳到内容" },
  more: { tr: "daha", en: "more", de: "weitere", fr: "de plus", zh: "更多" },
  advancedHint: { tr: "Analiz ve güvenlik ayrıntıları", en: "Analytics and security details", de: "Analysen und Sicherheitsdetails", fr: "Analyses et détails de sécurité", zh: "分析与安全详情" },
  moreHint: { tr: "Diğer sayfalar aramada", en: "Other pages are in search", de: "Weitere Seiten in der Suche", fr: "Autres pages dans la recherche", zh: "其他页面可在搜索中找到" },
};

/** Grup başına kenar çubuğunda görünen en fazla sayfa; kalanı komut paletinde (Ctrl/Cmd+K). */
const PRIMARY_PER_GROUP = 3;

/** Kilit ve yeniden doğrulama durumu — salt okunur gösterge; kilitleme düğmesi ayrı. */
function UnlockStatus({ onLock }: { onLock: () => void }) {
  const { t, pick } = usePreferences();
  const [remaining, setRemaining] = useState(() => adminUnlockMillisRemaining());
  const [reauth, setReauth] = useState(() => hasValidAdminReauth());

  useEffect(() => {
    let timer = 0;
    // Son dakikada saniyelik, öncesinde 5 sn'de bir (yalnız yerel saat; ağ isteği yok).
    const tick = () => {
      const left = adminUnlockMillisRemaining();
      setRemaining(left);
      setReauth(hasValidAdminReauth());
      timer = window.setTimeout(tick, unlockCountdownTickMs(left));
    };
    tick();
    // Sekme arka plandayken zamanlayıcı yavaşlar; öne gelince hemen güncel değeri göster.
    const refresh = () => {
      window.clearTimeout(timer);
      tick();
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const low = remaining > 0 && remaining < 5 * 60000;
  const title = `${pick(copy.unlocked)}: ${unlockCountdownLabel(remaining)}${reauth ? ` · ${pick(copy.reauthOk)}` : ""}`;
  return (
    <div className="adm-unlock" data-low={low ? "true" : undefined}>
      <span className="adm-unlock-chip" title={title} role="status" aria-label={title}>
        <ShieldCheck size={14} aria-hidden="true" />
        <span className="adm-unlock-text">{unlockCountdownLabel(remaining)}</span>
        {reauth && <span className="adm-unlock-dot" aria-hidden="true" />}
      </span>
      <button type="button" className="adm-icon-btn adm-lock-btn" onClick={onLock} aria-label={t("ad.lock")} title={t("ad.lock")}>
        <Lock size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

function AccountMenu({ onLock }: { onLock: () => void }) {
  const { t, pick } = usePreferences();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const user = readSessionHint();
  const label = user?.email ?? "";
  const initial = (user?.name || user?.email || "A").trim().charAt(0).toLocaleUpperCase("tr-TR");

  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const esc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        rootRef.current?.querySelector<HTMLElement>("button")?.focus();
      }
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      /* çıkış hiçbir koşulda engellenmemeli */
    }
    clearAdminSecurity();
    forgetSession();
    navigate("/login", { replace: true });
  };

  return (
    <div className="adm-account" ref={rootRef}>
      <button type="button" className="adm-avatar" aria-haspopup="menu" aria-expanded={open} aria-label={pick(copy.account)} onClick={() => setOpen((value) => !value)}>
        {initial}
      </button>
      {open && (
        <div className="adm-menu" role="menu">
          {label && <p className="adm-menu-id" title={label}>{label}</p>}
          <Link role="menuitem" to="/clientarea" className="adm-menu-item" onClick={() => setOpen(false)}>
            <ArrowLeft size={15} aria-hidden="true" />
            {t("ad.backToPanel")}
          </Link>
          <button
            role="menuitem"
            type="button"
            className="adm-menu-item"
            onClick={() => {
              setOpen(false);
              onLock();
            }}
          >
            <Lock size={15} aria-hidden="true" />
            {t("ad.lock")}
          </button>
          <button role="menuitem" type="button" className="adm-menu-item" onClick={() => void logout()}>
            <LogOut size={15} aria-hidden="true" />
            {t("panel.logout")}
          </button>
        </div>
      )}
    </div>
  );
}

export function AdminShell({
  internalMode,
  onLock,
  children,
}: {
  internalMode: boolean;
  onLock: () => void;
  children: React.ReactNode;
}) {
  const { t, pick, lang } = usePreferences();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const navigation = visibleAdminNav(internalMode);
  const pending = usePendingTickets();
  const abuse = usePendingAbuse();
  const current = findAdminNav(location.pathname);
  const isDetail = current ? location.pathname.replace(/\/+$/, "") !== current.item.to : false;

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
      setAdvancedOpen(localStorage.getItem(ADVANCED_KEY) === "1");
    } catch {
      /* depolama kapalı olabilir */
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((value) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, value ? "0" : "1");
      } catch {
        /* yok say */
      }
      return !value;
    });
  };

  const toggleAdvanced = () => {
    setAdvancedOpen((value) => {
      try {
        localStorage.setItem(ADVANCED_KEY, value ? "0" : "1");
      } catch {
        /* yok say */
      }
      return !value;
    });
  };

  // Sayfa değişince çekmece kapanır.
  useEffect(() => setDrawer(false), [location.pathname, location.hash]);

  // Ctrl/Cmd + K — her yerden palet.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPalette((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!drawer) return;
    const esc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawer(false);
        menuButton.current?.focus();
      }
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [drawer]);

  // Daraltılmış kenar çubuğu ve "Bugün" grubu her öğeyi gösterir; diğer gruplarda ilk birkaç
  // öğe, etkin sayfa ve rozetli öğe görünür, gerisi komut paletinden açılır.
  // Kapalı "Gelişmiş" grubunda yalnız etkin sayfa görünür.
  const isCurrent = (item: AdminNavItem) =>
    item.end ? location.pathname === item.to : location.pathname === item.to || location.pathname.startsWith(item.to + "/");
  const navVisible = (group: AdminNavGroup, item: AdminNavItem, index: number) =>
    group.collapsible
      ? advancedOpen || isCurrent(item)
      : collapsed || group.id === "today" || index < PRIMARY_PER_GROUP || Boolean(item.badge) || isCurrent(item);
  const hiddenCount = (group: AdminNavGroup) => group.items.filter((item, index) => !navVisible(group, item, index)).length;

  const closePalette = useCallback(() => setPalette(false), []);
  const shortcut = typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform) ? "⌘K" : "Ctrl K";
  const pageTitle = current ? navLabel(current.item, t, pick) : t("ad.title");

  return (
    <div
      className="admin-workspace adm-shell min-h-screen text-panel-text antialiased"
      data-collapsed={collapsed ? "true" : "false"}
      data-drawer={drawer ? "open" : "closed"}
      style={{ fontFamily: "'Inter', sans-serif" }}
    >
      <a href="#adm-content" className="adm-skip">{pick(copy.skip)}</a>

      {drawer && <div className="adm-scrim adm-drawer-scrim" onClick={() => setDrawer(false)} aria-hidden="true" />}

      <aside className="adm-sidebar" aria-label={t("ad.title")}>
        <div className="adm-sidebar-head">
          <Link to="/tiramisu" className="adm-brand" data-egg-logo="" aria-label={`${BRAND_NAME} — ${t("ad.title")}`}>
            <LogoMark size={22} />
            <LogoWordmark className="adm-brand-word text-[17px]" />
          </Link>
          <span className="nv-chip adm-brand-chip">{t("ad.title")}</span>
          <button type="button" className="adm-icon-btn adm-drawer-close" onClick={() => setDrawer(false)} aria-label={pick(copy.closeMenu)}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <nav className="adm-nav" aria-label={t("ad.title")}>
          {navigation.map((group) => (
            <div key={group.id} className="adm-nav-group" role="group" aria-label={pick(group.title)}>
              {group.collapsible ? (
                <button type="button" className="adm-nav-link adm-nav-toggle" onClick={toggleAdvanced} aria-expanded={advancedOpen} title={`${pick(group.title)} · ${pick(copy.advancedHint)}`}>
                  <SlidersHorizontal size={16} aria-hidden="true" />
                  <span className="adm-nav-text">{pick(group.title)}</span>
                  <ChevronDown size={14} aria-hidden="true" className="adm-nav-chevron" />
                </button>
              ) : (
                <p className="adm-nav-label">{pick(group.title)}</p>
              )}
              {group.items.filter((item, index) => navVisible(group, item, index)).map((item) => {
                const Icon = item.icon;
                const text = navLabel(item, t, pick);
                const badgeSource = item.badge === "abuseQuarantine" ? abuse : item.badge === "pendingTickets" ? pending : null;
                const badgeCount = badgeSource?.count ?? 0;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    title={badgeCount > 0 ? `${text} (${badgeCount})` : text}
                    className={({ isActive }) => `adm-nav-link${isActive ? " is-active" : ""}`}
                  >
                    <Icon size={16} aria-hidden="true" />
                    <span className="adm-nav-text">{text}</span>
                    {badgeCount > 0 && (
                      <span className="adm-nav-badge" data-pulse={badgeSource?.pulse ? "true" : undefined} title={item.badge === "abuseQuarantine" ? abuseCopy(lang).badgeTitle(badgeCount) : pick(pendingCopy.title(badgeCount))}>
                        {badgeCount}
                      </span>
                    )}
                  </NavLink>
                );
              })}
              {!group.collapsible && hiddenCount(group) > 0 && (
                <button type="button" className="adm-nav-more" onClick={() => { setDrawer(false); setPalette(true); }} title={pick(copy.moreHint)}>
                  +{hiddenCount(group)} {pick(copy.more)}
                  <kbd aria-hidden="true">{shortcut}</kbd>
                </button>
              )}
            </div>
          ))}
        </nav>

        <div className="adm-sidebar-foot">
          <div className="adm-drawer-prefs">
            <ThemeToggle />
            <LanguageSelect />
          </div>
          <button type="button" className="adm-nav-link adm-collapse" onClick={toggleCollapsed} aria-label={pick(collapsed ? copy.expand : copy.collapse)} aria-pressed={collapsed} title={pick(collapsed ? copy.expand : copy.collapse)}>
            {collapsed ? <PanelLeftOpen size={16} aria-hidden="true" /> : <PanelLeftClose size={16} aria-hidden="true" />}
            <span className="adm-nav-text">{pick(copy.collapse)}</span>
          </button>
        </div>
      </aside>

      <div className="adm-body">
        <header className="adm-topbar">
          <button
            ref={menuButton}
            type="button"
            className="adm-icon-btn adm-menu-btn"
            onClick={() => setDrawer(true)}
            aria-label={pick(copy.openMenu)}
            aria-expanded={drawer}
          >
            <Menu size={18} aria-hidden="true" />
          </button>

          <nav className="adm-crumbs" aria-label={pick(copy.breadcrumb)}>
            <ol>
              <li className="adm-crumb-root"><Link to="/tiramisu">{t("ad.title")}</Link></li>
              {current && current.item.to !== "/tiramisu" && (
                <li className="adm-crumb-group"><ChevronRight size={13} aria-hidden="true" />{pick(current.group.title)}</li>
              )}
              {current && current.item.to !== "/tiramisu" && (
                <li className={isDetail ? "" : "adm-crumb-current"} aria-current={isDetail ? undefined : "page"}>
                  <ChevronRight size={13} aria-hidden="true" />
                  {isDetail ? <Link to={current.item.to}>{pageTitle}</Link> : pageTitle}
                </li>
              )}
              {isDetail && (
                <li className="adm-crumb-current" aria-current="page"><ChevronRight size={13} aria-hidden="true" />{pick(copy.detail)}</li>
              )}
              {(!current || current.item.to === "/tiramisu") && (
                <li className="adm-crumb-current" aria-current="page"><ChevronRight size={13} aria-hidden="true" />{pageTitle}</li>
              )}
            </ol>
          </nav>

          <button type="button" className="adm-search" onClick={() => setPalette(true)} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K">
            <Search size={15} aria-hidden="true" />
            <span className="adm-search-text">{pick(copy.search)}</span>
            <kbd>{shortcut}</kbd>
          </button>

          <AdminQueueChip />

          <div className="adm-topbar-tools">
            <UnlockStatus onLock={onLock} />
            <div className="adm-theme"><ThemeToggle /></div>
            <div className="adm-lang"><LanguageSelect /></div>
            <AccountMenu onLock={onLock} />
          </div>
        </header>

        <main id="adm-content" tabIndex={-1} key={location.pathname} className="adm-main mx-auto w-full min-w-0 max-w-[104rem] px-4 py-6 sm:px-6 sm:py-8 2xl:px-10">
          {children}
        </main>
      </div>

      <CommandPalette open={palette} onClose={closePalette} internalMode={internalMode} />
    </div>
  );
}
