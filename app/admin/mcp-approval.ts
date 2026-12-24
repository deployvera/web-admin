// Not: Node birim testleri uzantısız içe aktarmayı çözemez; bu dosya bağımlılıksızdır.
import type { McpApprovalAction, AdminMcpApproval } from "../shared/admin-types.ts";
export type { McpApprovalAction, AdminMcpApproval } from "../shared/admin-types.ts";

export type ApprovalState = "pending" | "approved" | "denied" | "expired" | "used";

/** API durumunu ve süreyi tek bir görünür duruma indirger; bilinmeyen durum beklemede sayılmaz. */
export function approvalState(status: string | undefined, expiresAt: string | undefined, now: number): ApprovalState {
  const expired = Boolean(expiresAt) && Date.parse(expiresAt as string) <= now;
  switch ((status ?? "").toLowerCase()) {
    case "approved": return expired ? "expired" : "approved";
    case "pending": return expired ? "expired" : "pending";
    case "denied": return "denied";
    case "used": return "used";
    default: return "expired";
  }
}

export function formatCountdown(msRemaining: number): string {
  const total = Math.max(0, Math.ceil((Number.isFinite(msRemaining) ? msRemaining : 0) / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * Yönetici MCP yazma onayı (`/tiramisu/approve/:id`) için saf yardımcılar.
 * API: GET/POST /admin/mcp-approvals/:id[/approve|/deny] (host-api db/150).
 */

export type Localized = { tr: string; en: string; de: string; fr: string; zh: string };

const ID = /^apr_admin_[A-Za-z0-9_-]{20,40}$/;
export const isMcpApprovalId = (value: unknown): value is string => typeof value === "string" && ID.test(value);

const ACTIONS: Record<McpApprovalAction, { label: Localized; description: Localized; danger: boolean }> = {
  redeploy_deployment: {
    label: { tr: "Yeniden dağıt", en: "Redeploy", de: "Neu bereitstellen", fr: "Redéployer", zh: "重新部署" },
    description: {
      tr: "Dağıtım için yeni bir derleme ve yayın başlatılır.",
      en: "A new build and release is started for the deployment.",
      de: "Für die Bereitstellung wird ein neuer Build und eine neue Veröffentlichung gestartet.",
      fr: "Une nouvelle compilation et publication est lancée pour le déploiement.",
      zh: "将为该部署启动新的构建和发布。",
    },
    danger: false,
  },
  restart_deployment: {
    label: { tr: "Yeniden başlat", en: "Restart", de: "Neu starten", fr: "Redémarrer", zh: "重启" },
    description: {
      tr: "Dağıtım yeniden başlatılır; kısa süreli kesinti olabilir.",
      en: "The deployment is restarted; a short interruption is possible.",
      de: "Die Bereitstellung wird neu gestartet; eine kurze Unterbrechung ist möglich.",
      fr: "Le déploiement est redémarré ; une courte interruption est possible.",
      zh: "将重启该部署，可能出现短暂中断。",
    },
    danger: true,
  },
  cancel_build: {
    label: { tr: "Derlemeyi iptal et", en: "Cancel build", de: "Build abbrechen", fr: "Annuler la compilation", zh: "取消构建" },
    description: {
      tr: "Sıradaki veya süren derleme iptal edilir.",
      en: "The queued or running build is cancelled.",
      de: "Der wartende oder laufende Build wird abgebrochen.",
      fr: "La compilation en attente ou en cours est annulée.",
      zh: "将取消排队或正在运行的构建。",
    },
    danger: true,
  },
  reply_ticket: {
    label: { tr: "Destek yanıtı gönder", en: "Send support reply", de: "Support-Antwort senden", fr: "Envoyer une réponse du support", zh: "发送支持回复" },
    description: {
      tr: "Aşağıdaki metin müşteriye resmi destek yanıtı olarak gönderilir. Göndermeden önce tamamını okuyun.",
      en: "The text below is sent to the customer as an official support reply. Read all of it before approving.",
      de: "Der folgende Text wird dem Kunden als offizielle Support-Antwort gesendet. Lesen Sie ihn vollständig, bevor Sie genehmigen.",
      fr: "Le texte ci-dessous est envoyé au client comme réponse officielle du support. Lisez-le en entier avant d’approuver.",
      zh: "以下文本将作为官方支持回复发送给客户。批准前请完整阅读。",
    },
    danger: true,
  },
  send_upgrade_offer: {
    label: { tr: "Yükseltme teklifi e-postası gönder", en: "Send upgrade offer email", de: "Upgrade-Angebot per E-Mail senden", fr: "Envoyer l’e-mail d’offre de mise à niveau", zh: "发送升级优惠邮件" },
    description: {
      tr: "Aşağıdaki kişisel e-posta, listelenen ücretsiz müşterilere kurucu adına gönderilir. Alıcıları ve metni göndermeden önce tamamen okuyun. Gönderim anında uygunluk yeniden denetlenir.",
      en: "The personal email below is sent to the listed free customers in the founder's name. Read the recipients and the text in full before approving. Eligibility is re-checked at send time.",
      de: "Die folgende persönliche E-Mail wird im Namen des Gründers an die aufgeführten Gratis-Kunden gesendet. Lesen Sie Empfänger und Text vollständig, bevor Sie genehmigen. Die Berechtigung wird beim Senden erneut geprüft.",
      fr: "L’e-mail personnel ci-dessous est envoyé aux clients gratuits listés au nom du fondateur. Lisez les destinataires et le texte en entier avant d’approuver. L’éligibilité est revérifiée à l’envoi.",
      zh: "以下个人邮件将以创始人名义发送给列出的免费客户。批准前请完整阅读收件人和正文。发送时会重新检查资格。",
    },
    danger: true,
  },
  send_error_tracking_announcement: {
    label: { tr: "Hata takibi duyurusu gönder", en: "Send error tracking announcement", de: "Ankündigung zur Fehlerverfolgung senden", fr: "Envoyer l’annonce du suivi des erreurs", zh: "发送错误追踪公告" },
    description: {
      tr: "Aşağıdaki sabit duyuru e-postası, özelliğe erişimi olan (ücretli veya deneme) listelenen müşterilere gönderilir. Alıcıları ve metni göndermeden önce tamamen okuyun. Gönderim anında uygunluk yeniden denetlenir.",
      en: "The fixed announcement email below is sent to the listed customers who have the feature (paid or trial). Read the recipients and the text in full before approving. Eligibility is re-checked at send time.",
      de: "Die folgende feste Ankündigungs-E-Mail wird an die aufgeführten Kunden gesendet, die die Funktion nutzen können (bezahlt oder Test). Lesen Sie Empfänger und Text vollständig, bevor Sie genehmigen. Die Berechtigung wird beim Senden erneut geprüft.",
      fr: "L’e-mail d’annonce fixe ci-dessous est envoyé aux clients listés qui ont accès à la fonctionnalité (payant ou essai). Lisez les destinataires et le texte en entier avant d’approuver. L’éligibilité est revérifiée à l’envoi.",
      zh: "以下固定公告邮件将发送给列出的、可使用该功能的客户（付费或试用）。批准前请完整阅读收件人和正文。发送时会重新检查资格。",
    },
    danger: true,
  },
};

const UNKNOWN_ACTION = {
  label: { tr: "Bilinmeyen işlem", en: "Unknown action", de: "Unbekannte Aktion", fr: "Action inconnue", zh: "未知操作" },
  description: {
    tr: "Bu işlem türü tanınmıyor; onaylamayın.",
    en: "This action type is not recognized; do not approve it.",
    de: "Dieser Aktionstyp wird nicht erkannt; nicht genehmigen.",
    fr: "Ce type d’action n’est pas reconnu ; ne pas approuver.",
    zh: "无法识别此操作类型，请勿批准。",
  },
  danger: true,
};

export const mcpActionInfo = (action: string) =>
  (Object.hasOwn(ACTIONS, action) ? ACTIONS[action as McpApprovalAction] : UNKNOWN_ACTION);

export const isKnownMcpAction = (action: string): action is McpApprovalAction => Object.hasOwn(ACTIONS, action);

/** Yanıt metninin sayfada tamamen gösterilen biçimi: yalnız düz metin, kırpma yok. */
export function replyMessage(approval: Pick<AdminMcpApproval, "action" | "payload">): string | null {
  if (approval.action !== "reply_ticket") return null;
  return typeof approval.payload?.message === "string" ? approval.payload.message : "";
}

export type OfferRecipient = { masked: string; lang: string; country: string | null };
export type OfferPreview = { lang: "en" | "tr"; subject: string; text: string };
export type OfferSender = { fromName: string; from: string; replyTo: string };
export type OfferDisplay = { sender: OfferSender | null; recipients: OfferRecipient[]; preview: OfferPreview[]; skipped: Array<[string, number]> };

/**
 * send_upgrade_offer onay verisi (payload.display; host-api findTarget üretir). Bozuk/eksik veri güvenli tarafta boş döner:
 * alıcı listesi ya da metin eksikse onay verilemez. Metinler düz metin olarak gösterilir (HTML yorumlanmaz).
 */
export function offerDisplay(approval: Pick<AdminMcpApproval, "action" | "payload">): OfferDisplay | null {
  if (approval.action !== "send_upgrade_offer" && approval.action !== "send_error_tracking_announcement") return null;
  const d = approval.payload?.display as { sender?: unknown; recipients?: unknown; preview?: unknown; skipped?: unknown } | undefined;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const recipients = Array.isArray(d?.recipients)
    ? d.recipients.map((r: { masked?: unknown; lang?: unknown; country?: unknown }) => ({ masked: str(r?.masked), lang: str(r?.lang), country: str(r?.country) || null })).filter((r) => r.masked)
    : [];
  const previewSource = (d?.preview ?? {}) as Record<string, { subject?: unknown; text?: unknown } | undefined>;
  const preview = (["en", "tr"] as const)
    .map((lang) => ({ lang, subject: str(previewSource[lang]?.subject), text: str(previewSource[lang]?.text) }))
    .filter((p) => p.subject && p.text);
  const skipped = d?.skipped && typeof d.skipped === "object"
    ? Object.entries(d.skipped as Record<string, unknown>).filter(([, n]) => typeof n === "number" && n > 0) as Array<[string, number]>
    : [];
  const sd = d && typeof (d as { sender?: unknown }).sender === "object" ? (d as { sender: { from_name?: unknown; from?: unknown; reply_to?: unknown } }).sender : null;
  const sender = sd && str(sd.from) ? { fromName: str(sd.from_name), from: str(sd.from), replyTo: str(sd.reply_to) } : null;
  return { sender, recipients, preview, skipped };
}

/** Onaylanabilir mi: bekleyen, süresi dolmamış ve bilinen bir eylem (yanıt için metin dolu). */
export function canDecide(approval: AdminMcpApproval, now: number): boolean {
  if (approvalState(approval.status, approval.expiresAt, now) !== "pending") return false;
  if (!isKnownMcpAction(approval.action)) return false;
  const message = replyMessage(approval);
  const offer = offerDisplay(approval);
  if (offer) return offer.recipients.length > 0 && offer.preview.length === 2 && offer.sender !== null;
  return message === null || message.trim().length > 0;
}

export const mcpApprovalState = (approval: AdminMcpApproval | undefined, override: ApprovalState | null, now: number): ApprovalState =>
  override ?? approvalState(approval?.status, approval?.expiresAt, now);

export const mcpApprovalCopy = {
  title: { tr: "Yönetici MCP işlem onayı", en: "Admin MCP action approval", de: "Admin-MCP-Aktion genehmigen", fr: "Approbation d’une action MCP admin", zh: "管理员 MCP 操作批准" },
  intro: {
    tr: "Yönetici MCP, aşağıdaki işlemi yapmak için onayınızı bekliyor. Onay tek kullanımlıktır ve süresi dolunca geçersiz olur.",
    en: "The admin MCP is waiting for your approval to perform the action below. Approval is single-use and expires automatically.",
    de: "Das Admin-MCP wartet auf Ihre Genehmigung für die folgende Aktion. Die Genehmigung gilt einmalig und läuft automatisch ab.",
    fr: "Le MCP admin attend votre approbation pour effectuer l’action ci-dessous. L’approbation est à usage unique et expire automatiquement.",
    zh: "管理员 MCP 正在等待您批准以下操作。批准仅可使用一次，并会自动过期。",
  },
  action: { tr: "İşlem", en: "Action", de: "Aktion", fr: "Action", zh: "操作" },
  target: { tr: "Hedef", en: "Target", de: "Ziel", fr: "Cible", zh: "目标" },
  buildId: { tr: "Derleme", en: "Build", de: "Build", fr: "Compilation", zh: "构建" },
  expiresIn: { tr: "Kalan süre", en: "Time left", de: "Verbleibende Zeit", fr: "Temps restant", zh: "剩余时间" },
  requestedAt: { tr: "İstek zamanı", en: "Requested", de: "Angefragt", fr: "Demandé", zh: "请求时间" },
  message: { tr: "Müşteriye gidecek metin", en: "Text that will be sent to the customer", de: "Text, der an den Kunden gesendet wird", fr: "Texte qui sera envoyé au client", zh: "将发送给客户的文本" },
  characters: { tr: "karakter", en: "characters", de: "Zeichen", fr: "caractères", zh: "个字符" },
  sender: { tr: "Gönderen", en: "From", de: "Absender", fr: "Expéditeur", zh: "发件人" },
  replyTo: { tr: "Yanıt adresi", en: "Reply-To", de: "Antwort an", fr: "Répondre à", zh: "回复地址" },
  recipients: { tr: "Alıcılar (maskeli)", en: "Recipients (masked)", de: "Empfänger (maskiert)", fr: "Destinataires (masqués)", zh: "收件人（已脱敏）" },
  recipientsCount: { tr: "alıcı", en: "recipients", de: "Empfänger", fr: "destinataires", zh: "位收件人" },
  skipped: { tr: "Atlananlar", en: "Skipped", de: "Übersprungen", fr: "Ignorés", zh: "已跳过" },
  language: { tr: "Dil", en: "Language", de: "Sprache", fr: "Langue", zh: "语言" },
  country: { tr: "Ülke", en: "Country", de: "Land", fr: "Pays", zh: "国家" },
  offerPreview: { tr: "E-posta metni (İngilizce ve Türkçe; diğer diller aynı içeriğin çevirisidir)", en: "Email text (English and Turkish; other languages are translations of the same content)", de: "E-Mail-Text (Englisch und Türkisch; andere Sprachen sind Übersetzungen desselben Inhalts)", fr: "Texte de l’e-mail (anglais et turc ; les autres langues sont des traductions du même contenu)", zh: "邮件正文（英文和土耳其文；其他语言为同一内容的翻译）" },
  subjectLabel: { tr: "Konu", en: "Subject", de: "Betreff", fr: "Objet", zh: "主题" },
  placeholderNote: { tr: "[ad] ve [proje] gönderimde her alıcı için gerçek değerlerle değişir.", en: "[first name] and [project] are replaced with each recipient's real values when sent.", de: "[first name] und [project] werden beim Senden durch die echten Werte jedes Empfängers ersetzt.", fr: "[first name] et [project] sont remplacés par les valeurs réelles de chaque destinataire à l’envoi.", zh: "发送时，[first name] 和 [project] 会替换为每位收件人的真实值。" },
  noRecipients: { tr: "Alıcı bilgisi eksik; onay verilemez.", en: "Recipient data is missing; it cannot be approved.", de: "Empfängerdaten fehlen; Genehmigung nicht möglich.", fr: "Les données des destinataires manquent ; approbation impossible.", zh: "缺少收件人数据，无法批准。" },
  approve: { tr: "Onayla", en: "Approve", de: "Genehmigen", fr: "Approuver", zh: "批准" },
  deny: { tr: "Reddet", en: "Deny", de: "Ablehnen", fr: "Refuser", zh: "拒绝" },
  working: { tr: "İşleniyor…", en: "Working…", de: "Wird verarbeitet…", fr: "Traitement…", zh: "处理中…" },
  approvedTitle: { tr: "Onaylandı", en: "Approved", de: "Genehmigt", fr: "Approuvé", zh: "已批准" },
  approvedText: {
    tr: "İşlem onaylandı. MCP istemcisi aynı çağrıyı onay numarasıyla tekrarlayınca çalışır.",
    en: "The action is approved. It runs when the MCP client repeats the same call with the approval id.",
    de: "Die Aktion ist genehmigt. Sie wird ausgeführt, wenn der MCP-Client denselben Aufruf mit der Genehmigungs-ID wiederholt.",
    fr: "L’action est approuvée. Elle s’exécute lorsque le client MCP répète le même appel avec l’identifiant d’approbation.",
    zh: "操作已批准。MCP 客户端携带批准 ID 重复同一调用后将执行。",
  },
  deniedTitle: { tr: "Reddedildi", en: "Denied", de: "Abgelehnt", fr: "Refusé", zh: "已拒绝" },
  deniedText: { tr: "İşlem reddedildi; hiçbir şey çalıştırılmayacak.", en: "The action was denied; nothing will run.", de: "Die Aktion wurde abgelehnt; es wird nichts ausgeführt.", fr: "L’action a été refusée ; rien ne sera exécuté.", zh: "操作已被拒绝，不会执行任何内容。" },
  expiredTitle: { tr: "Süresi doldu", en: "Expired", de: "Abgelaufen", fr: "Expiré", zh: "已过期" },
  expiredText: { tr: "Bu onayın süresi doldu. MCP istemcisinden yeni bir istek isteyin.", en: "This approval has expired. Ask the MCP client for a new request.", de: "Diese Genehmigung ist abgelaufen. Fordern Sie beim MCP-Client eine neue Anfrage an.", fr: "Cette approbation a expiré. Demandez une nouvelle requête au client MCP.", zh: "此批准已过期。请让 MCP 客户端重新发起请求。" },
  usedTitle: { tr: "Zaten kullanıldı", en: "Already used", de: "Bereits verwendet", fr: "Déjà utilisé", zh: "已使用" },
  usedText: { tr: "Bu onay daha önce kullanıldı.", en: "This approval was already used.", de: "Diese Genehmigung wurde bereits verwendet.", fr: "Cette approbation a déjà été utilisée.", zh: "此批准已被使用。" },
  notFoundTitle: { tr: "Onay bulunamadı", en: "Approval not found", de: "Genehmigung nicht gefunden", fr: "Approbation introuvable", zh: "未找到批准" },
  notFoundText: { tr: "Bu adresle eşleşen bir onay yok.", en: "There is no approval for this address.", de: "Für diese Adresse gibt es keine Genehmigung.", fr: "Aucune approbation ne correspond à cette adresse.", zh: "此地址没有对应的批准。" },
  unknownText: { tr: "Bu işlem türü tanınmıyor. Onay verilemez.", en: "This action type is not recognized. It cannot be approved.", de: "Dieser Aktionstyp wird nicht erkannt. Er kann nicht genehmigt werden.", fr: "Ce type d’action n’est pas reconnu. Il ne peut pas être approuvé.", zh: "无法识别此操作类型，无法批准。" },
  backToAdmin: { tr: "Yönetim paneline dön", en: "Back to admin", de: "Zurück zur Verwaltung", fr: "Retour à l’administration", zh: "返回管理后台" },
  failed: { tr: "İşlem tamamlanamadı. Daha sonra yeniden deneyin.", en: "The request could not be completed. Try again later.", de: "Die Anfrage konnte nicht abgeschlossen werden. Versuchen Sie es später erneut.", fr: "La requête n’a pas pu aboutir. Réessayez plus tard.", zh: "无法完成请求，请稍后重试。" },
} satisfies Record<string, Localized>;
