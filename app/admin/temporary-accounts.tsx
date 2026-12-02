import { useState } from "react";
import { Check, Copy, UserCog } from "lucide-react";
import type { Route } from "./+types/temporary-accounts";
import { useApi } from "../api/use-api";
import { apiMessage } from "../api/errors";
import { DateText } from "../components/datetime";
import { confirmAction, Modal } from "../components/confirmation-dialog";
import { usePreferences } from "../i18n/context";
import { brandName } from "../lib/brand";
import { AsyncSection, Card, EmptyState, PageHeader, RefreshButton } from "../clientarea/ui";
import { accountStatusTone, endOfDayIso, expiryLabel } from "./internal-admin";

export function meta() {
}

const PRESETS = [7, 30, 90] as const;

const copy = {
  username: { tr: "Kullanıcı adı", en: "Username", de: "Benutzername", fr: "Nom d’utilisateur", zh: "用户名" },
  name: { tr: "Ad", en: "Name", de: "Name", fr: "Nom", zh: "姓名" },
  email: { tr: "E-posta (isteğe bağlı)", en: "Email (optional)", de: "E-Mail (optional)", fr: "E-mail (facultatif)", zh: "邮箱（可选）" },
  expires: { tr: "Bitiş tarihi", en: "Expires", de: "Ablaufdatum", fr: "Expiration", zh: "到期日" },
  status: { tr: "Durum", en: "Status", de: "Status", fr: "Statut", zh: "状态" },
  lastLogin: { tr: "Son giriş", en: "Last sign-in", de: "Letzte Anmeldung", fr: "Dernière connexion", zh: "上次登录" },
  projects: { tr: "Proje sayısı", en: "Projects", de: "Projekte", fr: "Projets", zh: "项目数" },
  actions: { tr: "İşlemler", en: "Actions", de: "Aktionen", fr: "Actions", zh: "操作" },
  never: { tr: "Hiç", en: "Never", de: "Nie", fr: "Jamais", zh: "从未" },
  duration: { tr: "Süre", en: "Duration", de: "Laufzeit", fr: "Durée", zh: "期限" },
  days: { tr: "gün", en: "days", de: "Tage", fr: "jours", zh: "天" },
  customDate: { tr: "veya özel bitiş tarihi", en: "or a custom end date", de: "oder eigenes Enddatum", fr: "ou une date de fin précise", zh: "或自定义结束日期" },
  submit: { tr: "Hesabı oluştur", en: "Create account", de: "Konto erstellen", fr: "Créer le compte", zh: "创建账户" },
  cancel: { tr: "Vazgeç", en: "Cancel", de: "Abbrechen", fr: "Annuler", zh: "取消" },
  extend: { tr: "Süre uzat", en: "Extend", de: "Verlängern", fr: "Prolonger", zh: "延期" },
  disable: { tr: "Devre dışı bırak", en: "Disable", de: "Deaktivieren", fr: "Désactiver", zh: "停用" },
  enable: { tr: "Etkinleştir", en: "Enable", de: "Aktivieren", fr: "Activer", zh: "启用" },
  passwordTitle: { tr: "Geçici parola", en: "Temporary password", de: "Temporäres Passwort", fr: "Mot de passe temporaire", zh: "临时密码" },
  copy: { tr: "Kopyala", en: "Copy", de: "Kopieren", fr: "Copier", zh: "复制" },
  copied: { tr: "Kopyalandı", en: "Copied", de: "Kopiert", fr: "Copié", zh: "已复制" },
  done: { tr: "Tamam", en: "Done", de: "Fertig", fr: "Terminé", zh: "完成" },
  confirmDisable: { tr: "Hesap devre dışı bırakılsın mı? Kullanıcı giriş yapamaz.", en: "Disable this account? The user will not be able to sign in.", de: "Konto deaktivieren? Der Nutzer kann sich nicht mehr anmelden.", fr: "Désactiver ce compte ? L’utilisateur ne pourra plus se connecter.", zh: "停用该账户？用户将无法登录。" },
  confirmEnable: { tr: "Hesap yeniden etkinleştirilsin mi?", en: "Enable this account again?", de: "Konto wieder aktivieren?", fr: "Réactiver ce compte ?", zh: "重新启用该账户？" },
  usernameTaken: { tr: "Bu kullanıcı adı kullanımda.", en: "This username is already taken.", de: "Dieser Benutzername ist vergeben.", fr: "Ce nom d’utilisateur est déjà pris.", zh: "该用户名已被占用。" },
  invalidUsername: { tr: "Kullanıcı adı geçersiz. Harf, rakam, nokta, tire ve alt çizgi kullanın.", en: "Invalid username. Use letters, digits, dots, dashes and underscores.", de: "Ungültiger Benutzername. Verwenden Sie Buchstaben, Ziffern, Punkt, Bindestrich und Unterstrich.", fr: "Nom d’utilisateur invalide. Utilisez lettres, chiffres, points, tirets et tirets bas.", zh: "用户名无效，请使用字母、数字、点、短横线或下划线。" },
  invalidExpiry: { tr: "Bitiş tarihi geçersiz.", en: "Invalid end date.", de: "Ungültiges Enddatum.", fr: "Date de fin invalide.", zh: "结束日期无效。" },
  status_ACTIVE: { tr: "Etkin", en: "Active", de: "Aktiv", fr: "Actif", zh: "有效" },
  status_EXPIRED: { tr: "Süresi doldu", en: "Expired", de: "Abgelaufen", fr: "Expiré", zh: "已过期" },
  status_DISABLED: { tr: "Devre dışı", en: "Disabled", de: "Deaktiviert", fr: "Désactivé", zh: "已停用" },
};

function PasswordReveal({ title, password, onClose }: { title: string; password: string; onClose: () => void }) {
  const { pick } = usePreferences();
  const [copied, setCopied] = useState(false);
  const copyIt = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Modal title={title} onClose={onClose} descriptionId="temp-password-note">
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <code data-dialog-focus tabIndex={0} className="min-w-0 flex-1 select-all break-all rounded-xl border border-panel-border bg-panel-bg px-3.5 py-3 font-mono text-sm text-fg" data-testid="temporary-password">{password}</code>
          <button type="button" className="adm-btn" onClick={() => void copyIt()} aria-label={pick(copy.copy)}>
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            {copied ? pick(copy.copied) : pick(copy.copy)}
          </button>
        </div>
        <p id="temp-password-note" className="text-xs leading-relaxed text-panel-muted">{pick(copy.passwordNote)}</p>
        <div className="flex justify-end"><button type="button" className="adm-btn adm-btn-primary" onClick={onClose}>{pick(copy.done)}</button></div>
      </div>
    </Modal>
  );
}

const inputClass = "w-full rounded-xl border border-panel-border bg-panel-bg px-3.5 py-2.5 text-sm text-fg outline-none transition-colors focus:border-accent/60";

function CreateDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (account: InternalAccount, password: string) => void }) {
  const { pick, t } = usePreferences();
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [date, setDate] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pending) return;
    const expiresAt = date ? endOfDayIso(date) : null;
    if (date && !expiresAt) { setError(pick(copy.invalidExpiry)); return; }
    setPending(true);
    setError(null);
    try {
      const result = await api.adminCreateInternalAccount({
        username: username.trim(),
        name: name.trim(),
        ...(email.trim() ? { email: email.trim() } : {}),
      });
      onCreated(result.account, result.temporaryPassword);
    } catch (caught) {
      const code = caught instanceof HostingApiError ? caught.code : undefined;
      setError(
        code === "USERNAME_TAKEN" ? pick(copy.usernameTaken)
        : code === "INVALID_USERNAME" ? pick(copy.invalidUsername)
        : code === "INVALID_EXPIRY" ? pick(copy.invalidExpiry)
        : t(apiMessage(caught).key),
      );
      setPending(false);
    }
  };

  return (
    <Modal title={pick(copy.create)} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <label className="block text-xs font-medium text-panel-muted">{pick(copy.username)}
        </label>
        <label className="block text-xs font-medium text-panel-muted">{pick(copy.name)}
        </label>
        <label className="block text-xs font-medium text-panel-muted">{pick(copy.email)}
          <input type="email" className={`${inputClass} mt-1.5`} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" maxLength={254} />
        </label>
        <fieldset>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            {PRESETS.map((days) => (
              <button key={days} type="button" aria-pressed={preset === days && !date} className={`adm-btn ${preset === days && !date ? "adm-btn-active" : ""}`} onClick={() => { setPreset(days); setDate(""); }}>
                {days} {pick(copy.days)}
              </button>
            ))}
          </div>
          <label className="mt-3 block text-xs text-panel-muted">{pick(copy.customDate)}
            <input type="date" className={`${inputClass} mt-1.5`} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </fieldset>
        {error && <p role="alert" className="text-xs text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="adm-btn" onClick={onClose}>{pick(copy.cancel)}</button>
          <button type="submit" className="adm-btn adm-btn-primary" disabled={pending || !username.trim() || !name.trim()}>{pick(copy.submit)}</button>
        </div>
      </form>
    </Modal>
  );
}

  const { pick, t } = usePreferences();
  const state = useApi(() => api.adminInternalAccounts().then((r) => r.accounts), []);
  const [creating, setCreating] = useState(false);
  const [reveal, setReveal] = useState<{ title: string; password: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const run = async (id: string, task: () => Promise<void>) => {
    setBusy(id);
    setActionError(null);
    try {
      await task();
      await state.reload();
    } catch (caught) {
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        description={pick(copy.lead)}
        action={
          <div className="flex items-center gap-2">
            <RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />
            <button type="button" className="adm-btn adm-btn-primary" onClick={() => setCreating(true)}>{pick(copy.create)}</button>
          </div>
        }
      />
      {actionError && <p role="alert" className="text-sm text-danger">{actionError}</p>}
      <AsyncSection
        state={state}
        empty={{
          when: (rows: InternalAccount[]) => rows.length === 0,
          render: <EmptyState icon={<UserCog size={26} />} title={pick(copy.empty)} description={pick(copy.emptyHint)} />,
        }}
      >
        {(rows: InternalAccount[]) => (
          <Card className="overflow-x-auto">
            <table className="adm-table-fixed">
              <thead>
                <tr>
                    <th key={label.en} scope="col" className="text-left">{pick(label)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const tone = accountStatusTone(row.status);
                  const disabled = row.status === "DISABLED";
                  return (
                    <tr key={row.id}>
                      <td className="font-mono">{row.username}</td>
                      <td>{row.name}</td>
                      <td>
                      </td>
                      <td>{row.lastLoginAt ? <DateText value={row.lastLoginAt} withTime /> : pick(copy.never)}</td>
                      <td>{row.projectCount}</td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                            <button key={days} type="button" className="adm-btn" disabled={busy === row.id || disabled} title={`${pick(copy.extend)} +${days} ${pick(copy.days)}`} aria-label={`${row.username}: ${pick(copy.extend)} +${days} ${pick(copy.days)}`}
                              +{days}
                            </button>
                          ))}
                          <button type="button" className="adm-btn" disabled={busy === row.id || disabled}
                            onClick={() => void (async () => {
                              if (!(await confirmAction(pick(copy.confirmReset)))) return;
                              await run(row.id, async () => {
                                const result = await api.adminResetInternalAccountPassword(row.id);
                                setReveal({ title: `${pick(copy.passwordTitle)} — ${row.username}`, password: result.temporaryPassword });
                              });
                            })()}>{pick(copy.reset)}</button>
                          <button type="button" className={`adm-btn ${disabled ? "" : "adm-btn-danger"}`} disabled={busy === row.id}
                            onClick={() => void (async () => {
                              if (!(await confirmAction(pick(disabled ? copy.confirmEnable : copy.confirmDisable)))) return;
                            })()}>{pick(disabled ? copy.enable : copy.disable)}</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        )}
      </AsyncSection>

      {creating && (
        <CreateDialog
          onClose={() => setCreating(false)}
          onCreated={(account, password) => {
            setCreating(false);
            setReveal({ title: `${pick(copy.passwordTitle)} — ${account.username}`, password });
            void state.reload();
          }}
        />
      )}
      {reveal && <PasswordReveal title={reveal.title} password={reveal.password} onClose={() => setReveal(null)} />}
    </div>
  );
}
