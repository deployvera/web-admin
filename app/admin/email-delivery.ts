/**
 * Yönetim "E-postalar" sayfası için saf yardımcılar ve 5 dilli metinler.
 * API (host-api GET /admin/emails) adres döndürmez: yalnız hash'in kısa hali ve alan adı.
 */

export const EMAIL_STATUSES = ["SENT", "FAILED", "SKIPPED_SUPPRESSED", "QUEUED"] as const;
export type EmailStatus = (typeof EMAIL_STATUSES)[number];
export type EmailWindow = "last_24h" | "last_7d";

export type EmailSummaryRow = { kind: string; status: EmailStatus; last_24h: number; last_7d: number };
export type EmailFailedRow = {
  id: string;
  kind: string;
  recipientHash: string;
  recipientDomain: string;
  errorCode: string | null;
  attempts: number;
  createdAt: string;
  lastAttemptAt: string;
  nextRetryAt: string | null;
  retryable: boolean;
};

/** tür → durum → sayı (seçilen pencere için). */
export function pivotByKind(rows: readonly EmailSummaryRow[], window: EmailWindow) {
  const kinds = new Map<string, Partial<Record<EmailStatus, number>>>();
  for (const row of rows) {
    const entry = kinds.get(row.kind) ?? {};
    entry[row.status] = (entry[row.status] ?? 0) + Number(row[window] ?? 0);
    kinds.set(row.kind, entry);
  }
  return [...kinds.entries()]
    .map(([kind, counts]) => ({ kind, counts, total: Object.values(counts).reduce((sum, n) => sum + (n ?? 0), 0) }))
    .filter((row) => row.total > 0)
    .sort((a, b) => (b.counts.FAILED ?? 0) - (a.counts.FAILED ?? 0) || b.total - a.total || a.kind.localeCompare(b.kind));
}

export function failureShare(counts: Partial<Record<EmailStatus, number>>) {
  const failed = counts.FAILED ?? 0;
  const attempts = failed + (counts.SENT ?? 0);
  return attempts === 0 ? 0 : Math.round((failed / attempts) * 100);
}

export type EmailLang = "tr" | "en" | "de" | "fr" | "zh";

type Copy = {
  title: string;
  lead: string;
  window24: string;
  window7: string;
  byKind: string;
  colKind: string;
  colSent: string;
  colFailed: string;
  colSuppressed: string;
  colRate: string;
  failedList: string;
  colRecipient: string;
  colCode: string;
  colAttempts: string;
  colLast: string;
  retry: string;
  retrying: string;
  retryDone: string;
  retryFailed: string;
  retryNotRetryable: string;
  retryNote: string;
  notRetryable: string;
  nextRetry: string;
  none: string;
  noFailed: string;
  spike: (failed: number, total: number) => string;
  lastHour: string;
  privacy: string;
};

const COPY: Record<EmailLang, Copy> = {
  tr: {
    title: "E-postalar",
    lead: "Giden e-postaların sonucu. Adres saklanmaz; yalnızca özet (hash) ve alan adı gösterilir.",
    window24: "Son 24 saat", window7: "Son 7 gün", byKind: "Türe göre",
    colKind: "Tür", colSent: "Gönderildi", colFailed: "Başarısız", colSuppressed: "Bastırıldı", colRate: "Hata %",
    failedList: "Başarısız gönderimler", colRecipient: "Alıcı (hash · alan adı)", colCode: "Hata kodu", colAttempts: "Deneme", colLast: "Son deneme",
    retry: "Yeniden dene", retrying: "Deneniyor…", retryDone: "Yeniden deneme sonucu:", retryFailed: "Yeniden deneme yapılamadı.",
    retryNotRetryable: "Bu tür yeniden denenemez.",
    retryNote: "Otomatik yeniden deneme üstel beklemeyle en çok 3 kez yapılır; kod/bağlantı içeren e-postalar (OTP, şifre sıfırlama) hiç yeniden denenmez.",
    notRetryable: "Yeniden denenemez", nextRetry: "Sonraki deneme",
    none: "Henüz kayıt yok.", noFailed: "Başarısız gönderim yok.",
    spike: (failed, total) => `Son 1 saatte e-postaların %${Math.round((failed / total) * 100)}’i başarısız (${failed}/${total}). SMTP/SES durumunu kontrol edin.`,
    lastHour: "Son 1 saat", privacy: "Alıcı adresi, konu ve gövde saklanmaz.",
  },
  en: {
    title: "Emails",
    lead: "Outcome of outgoing e-mail. No address is stored; only a hash prefix and the domain are shown.",
    window24: "Last 24 hours", window7: "Last 7 days", byKind: "By kind",
    colKind: "Kind", colSent: "Sent", colFailed: "Failed", colSuppressed: "Suppressed", colRate: "Failure %",
    failedList: "Failed deliveries", colRecipient: "Recipient (hash · domain)", colCode: "Error code", colAttempts: "Attempts", colLast: "Last attempt",
    retry: "Retry", retrying: "Retrying…", retryDone: "Retry result:", retryFailed: "The retry could not be performed.",
    retryNotRetryable: "This kind cannot be retried.",
    retryNote: "Automatic retries use exponential backoff, at most 3 attempts; mails carrying codes or links (OTP, password reset) are never retried.",
    notRetryable: "Not retryable", nextRetry: "Next attempt",
    none: "No records yet.", noFailed: "No failed deliveries.",
    spike: (failed, total) => `${Math.round((failed / total) * 100)}% of e-mails failed in the last hour (${failed}/${total}). Check SMTP/SES.`,
    lastHour: "Last hour", privacy: "Recipient address, subject and body are not stored.",
  },
  de: {
    title: "E-Mails",
    lead: "Ergebnis ausgehender E-Mails. Keine Adresse wird gespeichert; angezeigt werden nur ein Hash-Präfix und die Domain.",
    window24: "Letzte 24 Stunden", window7: "Letzte 7 Tage", byKind: "Nach Art",
    colKind: "Art", colSent: "Gesendet", colFailed: "Fehlgeschlagen", colSuppressed: "Unterdrückt", colRate: "Fehler %",
    failedList: "Fehlgeschlagene Zustellungen", colRecipient: "Empfänger (Hash · Domain)", colCode: "Fehlercode", colAttempts: "Versuche", colLast: "Letzter Versuch",
    retry: "Erneut versuchen", retrying: "Wird versucht…", retryDone: "Ergebnis des Versuchs:", retryFailed: "Der erneute Versuch war nicht möglich.",
    retryNotRetryable: "Diese Art kann nicht erneut versucht werden.",
    retryNote: "Automatische Wiederholungen erfolgen mit exponentieller Wartezeit, höchstens 3 Versuche; Mails mit Codes oder Links (OTP, Passwort-Reset) werden nie wiederholt.",
    notRetryable: "Nicht wiederholbar", nextRetry: "Nächster Versuch",
    none: "Noch keine Einträge.", noFailed: "Keine fehlgeschlagenen Zustellungen.",
    spike: (failed, total) => `${Math.round((failed / total) * 100)} % der E-Mails sind in der letzten Stunde fehlgeschlagen (${failed}/${total}). SMTP/SES prüfen.`,
    lastHour: "Letzte Stunde", privacy: "Empfängeradresse, Betreff und Inhalt werden nicht gespeichert.",
  },
  fr: {
    title: "E-mails",
    lead: "Résultat des e-mails sortants. Aucune adresse n’est stockée ; seuls un préfixe de hash et le domaine sont affichés.",
    window24: "24 dernières heures", window7: "7 derniers jours", byKind: "Par type",
    colKind: "Type", colSent: "Envoyés", colFailed: "Échecs", colSuppressed: "Supprimés", colRate: "Échec %",
    failedList: "Envois en échec", colRecipient: "Destinataire (hash · domaine)", colCode: "Code d’erreur", colAttempts: "Tentatives", colLast: "Dernière tentative",
    retry: "Réessayer", retrying: "Nouvelle tentative…", retryDone: "Résultat de la nouvelle tentative :", retryFailed: "La nouvelle tentative n’a pas pu être effectuée.",
    retryNotRetryable: "Ce type ne peut pas être renvoyé.",
    retryNote: "Les nouvelles tentatives automatiques suivent un délai exponentiel, 3 au maximum ; les e-mails contenant un code ou un lien (OTP, réinitialisation) ne sont jamais renvoyés.",
    notRetryable: "Non renvoyable", nextRetry: "Prochaine tentative",
    none: "Aucun enregistrement.", noFailed: "Aucun envoi en échec.",
    spike: (failed, total) => `${Math.round((failed / total) * 100)} % des e-mails ont échoué la dernière heure (${failed}/${total}). Vérifiez SMTP/SES.`,
    lastHour: "Dernière heure", privacy: "L’adresse du destinataire, l’objet et le corps ne sont pas stockés.",
  },
  zh: {
    title: "邮件",
    lead: "外发邮件的结果。不保存邮箱地址，仅显示哈希前缀和域名。",
    window24: "最近 24 小时", window7: "最近 7 天", byKind: "按类型",
    colKind: "类型", colSent: "已发送", colFailed: "失败", colSuppressed: "已抑制", colRate: "失败率 %",
    failedList: "发送失败列表", colRecipient: "收件人（哈希 · 域名）", colCode: "错误码", colAttempts: "尝试次数", colLast: "最近尝试",
    retry: "重试", retrying: "重试中…", retryDone: "重试结果：", retryFailed: "无法执行重试。",
    retryNotRetryable: "此类型无法重试。",
    retryNote: "自动重试采用指数退避，最多 3 次；包含验证码或链接的邮件（OTP、密码重置）不会重试。",
    notRetryable: "不可重试", nextRetry: "下次尝试",
    none: "暂无记录。", noFailed: "没有发送失败的邮件。",
    spike: (failed, total) => `最近 1 小时内 ${Math.round((failed / total) * 100)}% 的邮件发送失败（${failed}/${total}）。请检查 SMTP/SES。`,
    lastHour: "最近 1 小时", privacy: "不保存收件人地址、主题和正文。",
  },
};

export const emailCopy = (lang: string): Copy => COPY[(lang in COPY ? lang : "en") as EmailLang];

/** Tür kodlarının insan okunur adı (5 dil); bilinmeyen tür koduyla gösterilir. */
const KIND_LABELS: Record<string, Record<EmailLang, string>> = {
  otp: { tr: "Doğrulama kodu", en: "Verification code", de: "Bestätigungscode", fr: "Code de vérification", zh: "验证码" },
  password_reset: { tr: "Şifre sıfırlama", en: "Password reset", de: "Passwort-Reset", fr: "Réinitialisation du mot de passe", zh: "密码重置" },
  password_changed: { tr: "Şifre değişti bildirimi", en: "Password changed notice", de: "Passwort geändert", fr: "Mot de passe modifié", zh: "密码已更改通知" },
  login_alert: { tr: "Giriş uyarısı", en: "Sign-in alert", de: "Anmeldewarnung", fr: "Alerte de connexion", zh: "登录提醒" },
  invoice_issued: { tr: "Fatura", en: "Invoice", de: "Rechnung", fr: "Facture", zh: "账单" },
  invoice_paid: { tr: "Ödeme alındı", en: "Payment received", de: "Zahlung erhalten", fr: "Paiement reçu", zh: "已收款" },
  invoice_overdue: { tr: "Vade hatırlatması", en: "Overdue reminder", de: "Zahlungserinnerung", fr: "Rappel d’échéance", zh: "逾期提醒" },
  invoice_suspended: { tr: "Askıya alma bildirimi", en: "Suspension notice", de: "Sperrmitteilung", fr: "Avis de suspension", zh: "暂停通知" },
  ticket_reply: { tr: "Destek yanıtı", en: "Support reply", de: "Support-Antwort", fr: "Réponse du support", zh: "支持回复" },
  deployment_failure: { tr: "Dağıtım hatası", en: "Deployment failure", de: "Deployment-Fehler", fr: "Échec de déploiement", zh: "部署失败" },
  complimentary_expiry: { tr: "Ücretsiz hizmet hatırlatması", en: "Complimentary expiry", de: "Gratisdienst-Ablauf", fr: "Fin de service offert", zh: "赠送服务到期" },
  onboarding_nudge: { tr: "Karşılama notu", en: "Onboarding note", de: "Willkommensnotiz", fr: "Note d’accueil", zh: "欢迎留言" },
  freemium_upsell: { tr: "Ücretsiz plan yükseltme", en: "Free plan upsell", de: "Upgrade Gratisplan", fr: "Mise à niveau gratuite", zh: "免费套餐升级" },
  first_deploy_review: { tr: "İlk dağıtım incelemesi", en: "First deploy review", de: "Erste Deploy-Bewertung", fr: "Avis premier déploiement", zh: "首次部署评价" },
  referral_invite_prompt: { tr: "Davet hatırlatması", en: "Referral prompt", de: "Empfehlungshinweis", fr: "Invitation parrainage", zh: "邀请提示" },
  referral_joined: { tr: "Davet katıldı", en: "Referral joined", de: "Empfehlung beigetreten", fr: "Parrainage rejoint", zh: "邀请已加入" },
  newsletter: { tr: "Bülten", en: "Newsletter", de: "Newsletter", fr: "Newsletter", zh: "快讯" },
  newsletter_confirm: { tr: "Bülten onayı", en: "Newsletter confirmation", de: "Newsletter-Bestätigung", fr: "Confirmation newsletter", zh: "订阅确认" },
};

export function kindLabel(kind: string, lang: string): string {
  const entry = KIND_LABELS[kind];
  if (!entry) return kind;
  return entry[(lang in entry ? lang : "en") as EmailLang];
}

export const EMAILS_NAV_LABEL = {
  tr: "E-postalar",
  en: "Emails",
  de: "E-Mails",
  fr: "E-mails",
  zh: "邮件",
};
