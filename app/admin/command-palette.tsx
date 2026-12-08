import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { CornerDownLeft, Search, User } from "lucide-react";
import { api, type AdminUser } from "../api/client";
import { usePreferences } from "../i18n/context";
import { navLabel, visibleAdminNav } from "./admin-nav";

type Entry = {
  id: string;
  group: string;
  label: string;
  hint?: string;
  to: string;
  icon: typeof Search;
  haystack: string;
};

const copy = {
  placeholder: { tr: "Sayfa ara veya e-posta ile kullanıcı bul", en: "Jump to a page or find a user by email", de: "Seite suchen oder Nutzer per E-Mail finden", fr: "Aller à une page ou chercher un utilisateur par e-mail", zh: "跳转页面或按邮箱查找用户" },
  pages: { tr: "Sayfalar", en: "Pages", de: "Seiten", fr: "Pages", zh: "页面" },
  users: { tr: "Kullanıcılar", en: "Users", de: "Nutzer", fr: "Utilisateurs", zh: "用户" },
  empty: { tr: "Sonuç yok. Sayfa adını ya da bir e-posta adresini deneyin.", en: "No results. Try a page name or an email address.", de: "Keine Treffer. Seitenname oder E-Mail versuchen.", fr: "Aucun résultat. Essayez un nom de page ou un e-mail.", zh: "没有结果。请尝试页面名称或邮箱。" },
  searching: { tr: "Kullanıcılar aranıyor…", en: "Searching users…", de: "Nutzer werden gesucht …", fr: "Recherche d’utilisateurs…", zh: "正在搜索用户…" },
  userError: { tr: "Kullanıcı araması şu an yapılamadı.", en: "User search is unavailable right now.", de: "Die Nutzersuche ist derzeit nicht verfügbar.", fr: "La recherche d’utilisateurs est indisponible.", zh: "暂时无法搜索用户。" },
  label: { tr: "Komut paleti", en: "Command palette", de: "Befehlspalette", fr: "Palette de commandes", zh: "命令面板" },
  hints: { tr: "↑↓ gezin · Enter aç · Esc kapat", en: "↑↓ move · Enter open · Esc close", de: "↑↓ bewegen · Enter öffnen · Esc schließen", fr: "↑↓ naviguer · Entrée ouvrir · Échap fermer", zh: "↑↓ 移动 · Enter 打开 · Esc 关闭" },
};

const fold = (value: string) => value.toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i");

export function CommandPalette({ open, onClose, internalMode }: { open: boolean; onClose: () => void; internalMode: boolean }) {
  const { t, pick } = usePreferences();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [userState, setUserState] = useState<"idle" | "loading" | "error">("idle");
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const returnFocus = useRef<HTMLElement | null>(null);

  const pages = useMemo<Entry[]>(
    () =>
      visibleAdminNav(internalMode).flatMap((group) =>
        group.items.map((item) => {
          const label = navLabel(item, t, pick);
          return {
            id: item.to,
            group: pick(copy.pages),
            label,
            hint: pick(group.title),
            to: item.to,
            icon: item.icon,
            haystack: fold(`${label} ${pick(group.title)} ${item.keywords ?? ""}`),
          };
        }),
      ),
    [internalMode, t, pick],
  );

  useEffect(() => {
    if (!open) return;
    returnFocus.current = document.activeElement as HTMLElement | null;
    setQuery("");
    setActive(0);
    setUsers([]);
    setUserState("idle");
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      cancelAnimationFrame(frame);
      returnFocus.current?.focus?.();
    };
  }, [open]);

  // Mevcut kullanıcı listesi ucu; yalnız en az 2 karakterde ve yazma durunca sorulur.
  useEffect(() => {
    if (!open) return;
    const term = query.trim();
    if (term.length < 2) {
      setUsers([]);
      setUserState("idle");
      return;
    }
    let cancelled = false;
    setUserState("loading");
    const timer = window.setTimeout(() => {
      api
        .adminUsers(term, "ALL")
        .then((result) => {
          if (cancelled) return;
          setUsers(result.users.slice(0, 6));
          setUserState("idle");
        })
        .catch(() => {
          if (cancelled) return;
          setUsers([]);
          setUserState("error");
        });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, open]);

  const entries = useMemo<Entry[]>(() => {
    const term = fold(query.trim());
    const matchedPages = term ? pages.filter((entry) => term.split(/\s+/).every((part) => entry.haystack.includes(part))) : pages;
    const matchedUsers: Entry[] = users.map((user) => ({
      id: `user-${user.id}`,
      group: pick(copy.users),
      label: user.email,
      hint: [user.name, user.surname].filter(Boolean).join(" ") || user.role,
      to: `/tiramisu/users/${user.id}`,
      icon: User,
      haystack: "",
    }));
    return [...matchedPages, ...matchedUsers];
  }, [pages, users, query, pick]);

  useEffect(() => setActive((value) => Math.min(value, Math.max(0, entries.length - 1))), [entries.length]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open || typeof document === "undefined") return null;

  const go = (entry: Entry | undefined) => {
    if (!entry) return;
    onClose();
    navigate(entry.to);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((value) => (entries.length ? (value + 1) % entries.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((value) => (entries.length ? (value - 1 + entries.length) % entries.length : 0));
    } else if (event.key === "Home") {
      if (event.target === inputRef.current) return;
      setActive(0);
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(entries[active]);
    } else if (event.key === "Tab") {
      // Odak palet dışına kaçmasın.
      event.preventDefault();
      inputRef.current?.focus();
    }
  };

  let lastGroup = "";
  return createPortal(
    <div className="adm-scrim adm-palette-scrim admin-workspace" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={pick(copy.label)} className="adm-palette" onKeyDown={onKeyDown}>
        <div className="adm-palette-input">
          <Search size={16} aria-hidden="true" />
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={entries[active] ? `${listId}-${active}` : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            placeholder={pick(copy.placeholder)}
            aria-label={pick(copy.placeholder)}
          />
          <kbd>Esc</kbd>
        </div>
        <ul id={listId} ref={listRef} role="listbox" aria-label={pick(copy.label)} className="adm-palette-list">
          {entries.map((entry, index) => {
            const heading = entry.group !== lastGroup;
            lastGroup = entry.group;
            const Icon = entry.icon;
            return (
              <li key={entry.id} role="presentation">
                {heading && <p className="adm-palette-group">{entry.group}</p>}
                <div
                  id={`${listId}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={index === active}
                  className="adm-palette-item"
                  onMouseMove={() => setActive(index)}
                  onClick={() => go(entry)}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span className="adm-palette-label">{entry.label}</span>
                  {entry.hint && <span className="adm-palette-hint">{entry.hint}</span>}
                  {index === active && <CornerDownLeft size={13} aria-hidden="true" className="adm-palette-enter" />}
                </div>
              </li>
            );
          })}
          {entries.length === 0 && userState !== "loading" && <li className="adm-palette-empty" role="presentation">{pick(copy.empty)}</li>}
        </ul>
        {userState === "loading" && (
          <div className="relative h-0.5 overflow-hidden bg-panel-border" aria-hidden="true">
            <div className="dw-sweep absolute inset-y-0 left-0 bg-accent" />
          </div>
        )}
        <div className="adm-palette-foot" aria-live="polite">
          <span>{userState === "loading" ? pick(copy.searching) : userState === "error" ? pick(copy.userError) : pick(copy.hints)}</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
