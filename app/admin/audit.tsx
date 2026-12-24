import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ChevronRight, GitCommitHorizontal, Search, UserRound, X } from "lucide-react";
import { api, type ActivityEntry } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { usePreferences } from "../i18n/context";
import { DateText } from "../components/datetime";
import { Card, PageHeader, AsyncSection, RefreshButton } from "../clientarea/ui";

type Source = "ALL" | ActivityEntry["source"];
type Result = "ALL" | "SUCCESS" | "FAILED";

const copy = {
  title: { tr: "Etkinlik ve denetim", en: "Activity and audit",
 de: "Aktivitäten und Audit",
 fr: "Activité et audit", zh: "活动与审计" },
  lead: { tr: "Tüm kullanıcı, giriş ve yönetici hareketleri tek kronolojik akışta. Kullanıcı hareketlerinde yalnız işlem metadatası tutulur; parola, token ve ortam değişkeni değerleri kaydedilmez.", en: "All user, login, and administrator actions in one chronological feed. User activity stores operation metadata only; passwords, tokens, and environment values are never recorded.",
 de: "Alle Benutzer-, Login- und Administratoraktionen in einem chronologischen Feed. Benutzeraktivität speichert nur Betriebs-Metadaten; Passwörter, Token und Umgebungswerte werden nie aufgezeichnet.",
 fr: "Toutes les actions de l'utilisateur, du login et de l'administrateur dans un seul flux chronologique. L'activité de l'utilisateur stocke uniquement les métadonnées d'exploitation; les mots de passe, les jetons et les valeurs d'environnement ne sont jamais enregistrés.", zh: "在一个时间线中查看用户、登录和管理员操作。用户活动仅保存操作元数据，不会记录密码、令牌或环境变量值。" },
  events: { tr: "Gösterilen olay", en: "Events shown",
 de: "Angezeigte Ereignisse",
 fr: "Événements présentés", zh: "显示事件" },
  people: { tr: "Farklı hesap", en: "Distinct accounts",
 de: "Verschiedene Konten",
 fr: "Comptes distincts", zh: "不同账户" },
  failed: { tr: "Başarısız işlem", en: "Failed actions",
 de: "fehlgeschlagene Maßnahmen",
 fr: "Actions échouées", zh: "失败操作" },
  ips: { tr: "Kaynak IP", en: "Source IPs",
 de: "Quell-IP-Adressen",
 fr: "Adresses IP sources", zh: "来源 IP" },
  search: { tr: "Kullanıcı, işlem, hedef, IP veya rota ara…", en: "Search user, action, target, IP, or route…",
 de: "Suchen Sie Benutzer, Aktion, Ziel, IP oder Route...",
 fr: "Rechercher l'utilisateur, l'action, la cible, l'IP ou la route...", zh: "搜索用户、操作、目标、IP 或路由…" },
  all: { tr: "Tümü", en: "All",
 de: "Alle",
 fr: "Tous", zh: "全部" },
  user: { tr: "Kullanıcı işlemi", en: "User action",
 de: "Benutzeraktion",
 fr: "Action de l'utilisateur", zh: "用户操作" },
  login: { tr: "Giriş", en: "Login",
 de: "Anmeldung",
 fr: "Connexion", zh: "登录" },
  admin: { tr: "Yönetici", en: "Administrator",
 de: "Administrator",
 fr: "Administrateur", zh: "管理员" },
  success: { tr: "Başarılı", en: "Successful",
 de: "Erfolgreich",
 fr: "Succès", zh: "成功" },
  failure: { tr: "Başarısız", en: "Failed",
 de: "fehlgeschlagen",
 fr: "Échec", zh: "失败" },
  actor: { tr: "Hesap", en: "Account",
 de: "Konto",
 fr: "Compte", zh: "账户" },
  target: { tr: "Hedef", en: "Target",
 de: "Ziel",
 fr: "Cible", zh: "目标" },
  unknownIp: { tr: "IP kaydedilmedi", en: "IP not recorded",
 de: "IP nicht erfasst",
 fr: "IP non enregistrée", zh: "未记录 IP" },
  noMatch: { tr: "Filtreye uygun etkinlik bulunamadı.", en: "No activity matches these filters.",
 de: "Keine Aktivität entspricht diesen Filtern.",
 fr: "Aucune activité ne correspond à ces filtres.", zh: "没有符合筛选条件的活动。" },
  records: { tr: "kayıt", en: "records",
 de: "Einträge",
 fr: "Enregistrements", zh: "条记录" },
  filter: { tr: "Filtreler", en: "Filters",
 de: "Filter",
 fr: "Filtres", zh: "筛选" },
};

const labels: Record<string, { tr: string; en: string; zh: string; de?: string; fr?: string }> = {
  LOGIN_SUCCESS: { tr: "Hesabına giriş yaptı", en: "Signed in",
 de: "Angemeldet",
 fr: "Connexion réussie", zh: "已登录" },
  LOGIN_FAILED: { tr: "Giriş denemesi başarısız oldu", en: "Sign-in attempt failed",
 de: "Anmeldeversuch fehlgeschlagen",
 fr: "Échec de la tentative de connexion", zh: "登录尝试失败" },
  SESSION_REVOKE: { tr: "Bir cihaz oturumunu kapattı", en: "Revoked a device session",
 de: "Gerätesitzung widerrufen",
 fr: "Session d’appareil révoquée", zh: "撤销了设备会话" },
  MFA_SETUP: { tr: "İki adımlı doğrulama kurulumunu başlattı", en: "Started two-factor setup",
 de: "Zwei-Faktor-Setup gestartet",
 fr: "Mise en place de deux facteurs", zh: "开始双重验证设置" },
  MFA_ENABLE: { tr: "İki adımlı doğrulamayı etkinleştirdi", en: "Enabled two-factor authentication",
 de: "Zwei-Faktor-Authentifizierung aktiviert",
 fr: "Authentification à deux facteurs activée", zh: "启用了双重验证" },
  MFA_DISABLE: { tr: "İki adımlı doğrulamayı kapattı", en: "Disabled two-factor authentication",
 de: "Zwei-Faktor-Authentifizierung deaktiviert",
 fr: "Authentification à deux facteurs désactivée", zh: "关闭了双重验证" },
  PASSWORD_CHANGE: { tr: "Şifresini değiştirdi", en: "Changed the account password",
 de: "Passwort des Kontos geändert",
 fr: "Changement du mot de passe du compte", zh: "更改了账户密码" },
  TRIAL_CREATE: { tr: "Deneme hizmeti oluşturdu", en: "Created a trial service",
 de: "Einen Probedienst eingerichtet",
 fr: "Création d'un service d'essai", zh: "创建了试用服务" },
  SERVICE_CREATE: { tr: "Yeni hizmet siparişi verdi", en: "Ordered a new service",
 de: "Bestellung eines neuen Dienstes",
 fr: "Commande d'un nouveau service", zh: "订购了新服务" },
  SERVICE_CANCEL: { tr: "Hizmetini iptal etti", en: "Cancelled a service",
 de: "Annulliert eine Dienstleistung",
 fr: "Annulé un service", zh: "取消了服务" },
  SERVICE_DELETE: { tr: "Hizmet kaydını sildi", en: "Deleted a service record",
 de: "Ein Service-Datensatz gelöscht",
 fr: "Supprimé un enregistrement de service", zh: "删除了服务记录" },
  PAYMENT_START: { tr: "Ödeme işlemini başlattı", en: "Started a payment",
 de: "Zahlung gestartet",
 fr: "Début d'un paiement", zh: "开始付款" },
  GITHUB_CONNECT: { tr: "GitHub hesabını bağladı", en: "Connected GitHub",
 de: "Verbundener GitHub",
 fr: "Connexion GitHub", zh: "连接了 GitHub" },
  GITHUB_DISCONNECT: { tr: "GitHub bağlantısını kaldırdı", en: "Disconnected GitHub",
 de: "Abschaltung von GitHub",
 fr: "Déconnecté GitHub", zh: "断开了 GitHub" },
  GITLAB_CONNECT: { tr: "GitLab hesabını bağladı", en: "Connected GitLab",
 de: "Verbundenes GitLab",
 fr: "Connecté GitLab", zh: "连接了 GitLab" },
  GITLAB_DISCONNECT: { tr: "GitLab bağlantısını kaldırdı", en: "Disconnected GitLab",
 de: "Abschaltung von GitLab",
 fr: "Déconnecté GitLab", zh: "断开了 GitLab" },
  DEPLOYMENT_CREATE: { tr: "Yeni uygulama oluşturdu", en: "Created an application",
 de: "Anwendung erstellt",
 fr: "Application créée", zh: "创建了应用" },
  DEPLOYMENT_UPDATE: { tr: "Uygulama ayarlarını güncelledi", en: "Updated application settings",
 de: "Aktualisierte Anwendungseinstellungen",
 fr: "Mise à jour des paramètres de l'application", zh: "更新了应用设置" },
  DEPLOYMENT_MOVE: { tr: "Uygulamayı başka hizmete taşıdı", en: "Moved an application",
 de: "Verschiebt eine Anwendung",
 fr: "Déplacement d'une application", zh: "移动了应用" },
  DEPLOYMENT_DEPLOY: { tr: "Dağıtım başlattı", en: "Started a deployment",
 de: "Start einer Bereitstellung",
 fr: "Démarrage d'un déploiement", zh: "启动了部署" },
  DEPLOYMENT_CONTROL: { tr: "Uygulamanın çalışma durumunu değiştirdi", en: "Changed application runtime state",
 de: "Geänderter Anwendungs-Laufzeit-Zustand",
 fr: "État d'exécution de l'application modifié", zh: "更改了应用运行状态" },
  DEPLOYMENT_SYNC: { tr: "Uygulama durumunu eşitledi", en: "Synchronized application state",
 de: "Synchronisierter Anwendungszustand",
 fr: "État d'application synchronisé", zh: "同步了应用状态" },
  DEPLOYMENT_ROLLBACK: { tr: "Önceki sürüme dönüş başlattı", en: "Started a rollback",
 de: "Ein Rollback gestartet",
 fr: "Démarré un retour en arrière", zh: "启动了回滚" },
  COMMIT_DEPLOY: { tr: "Belirli bir commit’i yayınladı", en: "Deployed a specific commit",
 de: "Bestimmten Commit bereitgestellt",
 fr: "Commit spécifique déployé", zh: "部署了指定提交" },
  AUTO_DEPLOY_UPDATE: { tr: "Otomatik dağıtım ayarını değiştirdi", en: "Changed automatic deployment",
 de: "Automatische Bereitstellung geändert",
 fr: "Déploiement automatique modifié", zh: "更改了自动部署" },
  DOMAIN_VERIFY: { tr: "Alan adı doğrulaması başlattı", en: "Started domain verification",
 de: "Begonnene Domain-Verifizierung",
 fr: "Vérification du domaine démarrée", zh: "开始域名验证" },
  DOMAIN_UPDATE: { tr: "Alan adı ayarını değiştirdi", en: "Changed domain settings",
 de: "Veränderte Domäneneinstellungen",
 fr: "Paramètres de domaine modifiés", zh: "更改了域名设置" },
  ENV_UPDATE: { tr: "Ortam değişkenlerini güncelledi", en: "Updated environment variables",
 de: "Aktualisierte Umgebungsvariablen",
 fr: "Variables d'environnement actualisées", zh: "更新了环境变量" },
  ENV_DELETE: { tr: "Ortam değişkeni sildi", en: "Deleted an environment variable",
 de: "Eine Umgebungsvariable gelöscht",
 fr: "Supprimé une variable d'environnement", zh: "删除了环境变量" },
  DATABASE_UPDATE: { tr: "Veritabanı işlemi yaptı", en: "Performed a database action",
 de: "Eine Datenbank-Aktion durchgeführt",
 fr: "Effectué une action de base de données", zh: "执行了数据库操作" },
  DATABASE_RESTORE: { tr: "Veritabanını yedekten geri yükledi", en: "Restored a database from a backup",
 de: "Eine Datenbank aus einem Backup wiederhergestellt",
 fr: "Restauré une base de données depuis une sauvegarde", zh: "从备份恢复了数据库" },
  DATABASE_SESSION: { tr: "Veritabanı yönetim oturumu açtı", en: "Opened a database management session",
 de: "Eine Datenbankverwaltungssitzung wurde geöffnet",
 fr: "Ouverture d'une séance de gestion de la base de données", zh: "打开了数据库管理会话" },
  TICKET_CREATE: { tr: "Destek talebi oluşturdu", en: "Created a support ticket",
 de: "Ein Support-Ticket erstellt",
 fr: "Création d'un ticket d'assistance", zh: "创建了支持工单" },
  TICKET_REPLY: { tr: "Destek talebine yanıt verdi", en: "Replied to a support ticket",
 de: "Antwort auf ein Support-Ticket",
 fr: "Répondu à un ticket d'assistance", zh: "回复了支持工单" },
  PROFILE_UPDATE: { tr: "Profil bilgilerini güncelledi", en: "Updated profile information",
 de: "Aktualisierte Profilinformationen",
 fr: "Informations actualisées sur le profil", zh: "更新了个人资料" },
  ADMIN_UNLOCK: { tr: "Yönetim paneli kilidini açtı", en: "Unlocked the admin area",
 de: "Entsperrt den Admin-Bereich",
 fr: "Déverrouillé la zone d'administration", zh: "解锁了管理区域" },
  ADMIN_LOCK: { tr: "Yönetim panelini kilitledi", en: "Locked the admin area",
 de: "Verriegelt den Admin-Bereich",
 fr: "Verrouillé la zone d'administration", zh: "锁定了管理区域" },
  ADMIN_UNLOCK_FAILED: { tr: "Yönetim kilidini açamadı", en: "Failed to unlock the admin area",
 de: "Fehler beim Entsperren des Admin-Bereichs",
 fr: "Impossible de déverrouiller la zone d'administration", zh: "未能解锁管理区域" },
  ADMIN_REAUTH_FAILED: { tr: "Hassas işlem doğrulaması başarısız oldu", en: "Sensitive action verification failed",
 de: "Die Überprüfung der Sensitivität ist fehlgeschlagen.",
 fr: "La vérification de l'action sensible a échoué", zh: "敏感操作验证失败" },
  ADMIN_ACCESS_DENIED: { tr: "Yönetim alanına yetkisiz erişim denedi", en: "Attempted unauthorized admin access",
 de: "Versuchter unbefugter Admin-Zugriff",
 fr: "Tentative d'accès non autorisé à l'administration", zh: "尝试未经授权访问管理区域" },
  USER_VIEW: { tr: "Müşteri bilgilerini görüntüledi", en: "Viewed customer details",
 de: "Angesehene Kundendaten",
 fr: "Détails du client vus", zh: "查看了客户信息" },
  USER_IP_HISTORY_VIEW: { tr: "Kullanıcı IP geçmişini görüntüledi", en: "Viewed user IP history",
 de: "IP-Verlauf des Benutzers angesehen",
 fr: "Historique des IP de l'utilisateur consulté", zh: "查看了用户IP历史" },
  IP_ACCOUNTS_LOOKUP: { tr: "IP ile hesap araması yaptı", en: "Looked up accounts by IP",
 de: "Konten per IP gesucht",
 fr: "Recherche de comptes par IP", zh: "按IP查询了账户" },
  USER_WORKSPACE_VIEW: { tr: "Müşteri operasyon ekranını görüntüledi", en: "Viewed customer operations",
 de: "Angesehene Kundenoperationen",
 fr: "Opérations client vues", zh: "查看了客户操作" },
  USER_STATUS: { tr: "Kullanıcı durumunu değiştirdi", en: "Changed user status",
 de: "Geänderter Benutzerstatus",
 fr: "Changement d'état de l'utilisateur", zh: "更改了用户状态" },
  PASSWORD_RESET: { tr: "Kullanıcı şifresini sıfırladı", en: "Reset a user password",
 de: "Benutzerkennwort zurücksetzen",
 fr: "Réinitialiser un mot de passe utilisateur", zh: "重置了用户密码" },
  PLAN_UPDATE: { tr: "Paket ayarlarını güncelledi", en: "Updated plan settings",
 de: "Aktualisierte Planeinstellungen",
 fr: "Mise à jour des paramètres du plan", zh: "更新了套餐设置" },
  SERVICE_STATUS: { tr: "Hizmet durumunu değiştirdi", en: "Changed service status",
 de: "Geänderter Dienststatus",
 fr: "État de service modifié", zh: "更改了服务状态" },
  SERVICE_COMPLIMENTARY_REVOKE: { tr: "Ücretsiz hizmeti geri aldı", en: "Revoked a complimentary service",
 de: "Kostenlosen Service widerrufen",
 fr: "Service gratuit révoqué", zh: "撤回了免费服务" },
  SERVICE_COMPLIMENTARY_GRANT: { tr: "Ücretsiz hizmet tanımladı", en: "Granted a complimentary service",
 de: "Gewährt einen kostenlosen Service",
 fr: "Accordé un service gratuit", zh: "授予了免费服务" },
  DESIGN_PARTNER_PILOT_GRANT: { tr: "30 günlük tasarım ortağı pilotu tanımladı", en: "Granted a 30-day design partner pilot",
 de: "Erteilt einen 30-Tage-Design-Partner-Piloten",
 fr: "Accordé un projet pilote d'un partenaire de conception de 30 jours", zh: "授予了 30 天设计合作伙伴试用" },
  INVOICE_CANCEL: { tr: "Faturayı iptal etti", en: "Cancelled an invoice",
 de: "Annulliert eine Rechnung",
 fr: "Annulé une facture", zh: "取消了账单" },
  INVOICE_TRANSFER_APPROVE: { tr: "Havale ödemesini onayladı", en: "Approved a bank transfer",
 de: "Genehmigt eine Banküberweisung",
 fr: "Approbation d'un virement bancaire", zh: "批准了银行转账" },
  INVOICE_REFUND: { tr: "Ödemeyi iade etti", en: "Refunded a payment",
 de: "Refundiert eine Zahlung",
 fr: "Remboursement d'un paiement", zh: "退款了付款" },
  BILLING_CRON_RUN: { tr: "Faturalama döngüsünü çalıştırdı", en: "Ran the billing cycle",
 de: "Den Abrechnungszyklus durchlaufen",
 fr: "Échéance du cycle de facturation", zh: "运行了计费周期" },
  USER_MUTATION: { tr: "Hesabında bir değişiklik yaptı", en: "Changed account data",
 de: "Veränderte Kontodaten",
 fr: "Données de compte modifiées", zh: "更改了账户数据" },
};

function sourceCopy(source: ActivityEntry["source"]) {
  return source === "USER" ? copy.user : source === "LOGIN" ? copy.login : copy.admin;
}

function targetLink(entry: ActivityEntry) {
  if (!entry.target_id) return null;
  if (entry.target_type === "user") return `/tiramisu/users/${entry.target_id}`;
  if (entry.target_type === "ticket") return `/tiramisu/tickets/${entry.target_id}`;
  if (entry.target_type === "deployment") return `/tiramisu/deployments/${entry.target_id}`;
  return null;
}

function details(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.entries(value).filter(([, item]) => item != null && typeof item !== "object");
}

function actionLabel(action: string) {
  return labels[action] ?? { tr: action.replaceAll("_", " "), en: action.replaceAll("_", " "),
 de: action.replaceAll("_", " "),
 fr: action.replaceAll("_", " "), zh: action.replaceAll("_", " ") };
}

export default function AdminAudit() {
  const { t, pick } = usePreferences();
  const [query,setQuery]=useState({includeOwn:false,page:0,source:"ALL" as Source,result:"ALL" as Result,search:""});
  const {includeOwn,page,source,result}=query;
  const [search,setSearch]=useState("");
  const [selected, setSelected] = useState<ActivityEntry | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const state = useApi(() => api.adminAudit({...query,offset:page*100}), [query]);
  usePolling(() => void state.refresh(), 30_000, page === 0 && !selected);
  useEffect(() => { if (selected) dialog.current?.showModal(); else dialog.current?.close(); }, [selected]);
  useEffect(()=>{const timer=window.setTimeout(()=>setQuery(current=>current.search===search.trim()?current:{...current,search:search.trim(),page:0}),250);return()=>window.clearTimeout(timer)},[search]);
  const setPage=(update:(page:number)=>number)=>setQuery(current=>({...current,page:update(current.page)}));
  const filtered=state.data?.entries??[];
  const groups = new Map<string, ActivityEntry[]>();
  for (const entry of filtered) { const rows = groups.get(entry.actor_email) ?? []; rows.push(entry); groups.set(entry.actor_email, rows); }
  return <div className="space-y-6">
    <PageHeader title={pick(copy.title)} description={pick({tr:"Müşterilerin son hareketleri. Ayrıntılar için bir olayı açın.",en:"Recent customer activity. Open an event for details.",de:"Letzte Kundenaktivität. Ereignis für Details öffnen.",fr:"Activité récente des clients. Ouvrez un événement pour les détails.",zh:"客户近期活动。打开事件查看详情。"})} action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt}/>} />
    <Card className="space-y-4 p-4">
      <div className="relative"><Search size={16} className="absolute left-3 top-3 text-panel-muted"/><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder={pick(copy.search)} aria-label={pick(copy.search)} className="w-full rounded-xl border border-panel-border bg-panel-bg py-2.5 pl-10 pr-4 text-sm text-fg"/></div>
      <div className="flex flex-wrap items-center gap-2">{(["ALL", "USER", "LOGIN", "ADMIN"] as Source[]).map(value => <button key={value} type="button" aria-pressed={source === value} onClick={() => setQuery(current=>({...current,source:value,page:0}))} className={`adm-btn ${source === value ? "adm-btn-active" : ""}`}>{value === "ALL" ? pick(copy.all) : pick(sourceCopy(value))}</button>)}
        <select value={result} onChange={e => {const value=e.target.value as Result;setQuery(current=>({...current,result:value,page:0}))}} aria-label={pick(copy.filter)} className="text-sm">{(["ALL", "SUCCESS", "FAILED"] as Result[]).map(value => <option key={value} value={value}>{value === "ALL" ? pick(copy.all) : value === "SUCCESS" ? pick(copy.success) : pick(copy.failed)}</option>)}</select>
        <label className="ml-auto flex items-center gap-2 text-sm text-panel-muted"><input type="checkbox" checked={includeOwn} onChange={e => {const checked=e.target.checked;setQuery(current=>({...current,includeOwn:checked,page:0}))}}/>{pick({tr:"Kendi işlemlerimi de göster",en:"Include my activity",de:"Eigene Aktivität anzeigen",fr:"Inclure mon activité",zh:"包含我的活动"})}</label>
      </div>
    </Card>
    <AsyncSection state={state}>
      {() => <>{groups.size === 0 && <Card className="p-10 text-center text-sm text-panel-muted">{pick(copy.noMatch)}</Card>}{[...groups].map(([email, entries]) => <Card key={email} className="overflow-hidden">
        <header className="flex items-center gap-3 border-b border-panel-border px-5 py-4"><UserRound size={18} className="text-accent"/><h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{email}</h2><span className="text-xs text-panel-muted">{entries.length} {pick(copy.records)}</span></header>
        <ol className="audit-timeline">{entries.map(entry => <li key={`${entry.source}-${entry.id}`}><button type="button" onClick={() => setSelected(entry)} className="group flex w-full items-center gap-4 px-5 py-3 text-left hover:bg-panel-hover">
          <GitCommitHorizontal aria-hidden="true" size={18} className={`shrink-0 ${entry.success ? "text-accent" : "text-danger"}`}/><span className="min-w-0 flex-1"><span className="block truncate text-sm text-fg">{pick(actionLabel(entry.action))}</span><span className="mt-0.5 block truncate text-xs text-panel-muted">{entry.target_type || pick(sourceCopy(entry.source))}{entry.target_id ? ` · ${entry.target_id.slice(0,8)}` : ""}</span></span><span className="shrink-0 text-xs text-panel-muted"><DateText value={entry.created_at} withTime/></span><ChevronRight size={14} className="shrink-0 text-panel-muted"/>
        </button></li>)}</ol>
      </Card>)}<nav aria-label={pick({tr:"Etkinlik sayfaları",en:"Activity pages",de:"Aktivitätsseiten",fr:"Pages d’activité",zh:"活动分页"})} className="flex items-center justify-between text-sm"><button disabled={page === 0 || state.loading} onClick={() => setPage(p => p-1)} className="adm-btn">{pick({tr:"Önceki",en:"Previous",de:"Zurück",fr:"Précédent",zh:"上一页"})}</button><span className="text-panel-muted">{page+1}</span><button disabled={!state.data?.hasMore || state.loading} onClick={() => setPage(p => p+1)} className="adm-btn">{pick({tr:"Daha eski hareketler",en:"Older activity",de:"Ältere Aktivität",fr:"Activité plus ancienne",zh:"更早活动"})}</button></nav></>}
    </AsyncSection>
    <dialog ref={dialog} onCancel={() => setSelected(null)} onClose={() => setSelected(null)} onClick={e => {if(e.target === e.currentTarget)setSelected(null);}} aria-labelledby="audit-detail-title" className="panel-modal-surface m-auto max-h-[85dvh] audit-detail-dialog overflow-y-auto rounded-2xl border border-panel-border bg-panel-card p-6 text-fg shadow-2xl backdrop:bg-black/60">
      {selected && <><div className="flex items-center gap-4"><h2 id="audit-detail-title" className="flex-1 text-lg font-semibold">{pick(actionLabel(selected.action))}</h2><button type="button" autoFocus onClick={() => setSelected(null)} aria-label={pick({tr:"Kapat",en:"Close",de:"Schließen",fr:"Fermer",zh:"关闭"})} className="rounded-lg border border-panel-border p-2"><X size={18}/></button></div><p className="mt-4 break-all text-sm">{selected.actor_email}</p><p className="mt-2 text-xs text-panel-muted"><DateText value={selected.created_at} withTime/> · {selected.success ? pick(copy.success) : pick(copy.failure)}</p>
      {targetLink(selected) && <Link to={targetLink(selected)!} className="mt-4 inline-flex text-sm text-accent" onClick={() => setSelected(null)}>{pick(copy.target)} →</Link>}
      <dl className="mt-5 grid gap-4 border-t border-panel-border pt-5 sm:grid-cols-2">{[[pick(copy.target), selected.source], ["IP", selected.ip || "—"], ...details(selected.detail)].map(([key,value]) => <div key={String(key)} className="min-w-0"><dt className="text-xs text-panel-muted">{String(key)}</dt><dd className="mt-1 break-all text-sm">{String(value)}</dd></div>)}</dl>{selected.user_agent && <p className="mt-5 break-all border-t border-panel-border pt-4 font-mono text-xs text-panel-muted">{selected.user_agent}</p>}</>}
    </dialog>
  </div>;
}
