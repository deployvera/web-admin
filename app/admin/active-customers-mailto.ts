/**
 * "En aktif müşteriler" sayfası için mailto ve pano metni yardımcıları (saf fonksiyonlar, ağ/DOM yok).
 * Adres yalnız admin kilidi açıkken tam gelir; maskeli adres (ör. "yu****@site.com") için bağlantı üretilmez.
 * Bağlantı yalnızca tarayıcının varsayılan posta uygulamasını açar; hiçbir şey otomatik gönderilmez.
 */

export type MailDraftParts = { lang: "tr" | "en"; text: string };

/** Gövde bu uzunluğu aşarsa mailto bağlantısı üretilmez (istemci/posta uygulaması sınırları). */
export const MAILTO_BODY_MAX = 1800;

const SUBJECT: Record<"tr" | "en", string> = {
  tr: "DeployVera projeniz hakkında",
  en: "About your DeployVera project",
};

const EMAIL_RE = /^[^\s@*•]+@[^\s@*•]+\.[^\s@*•]+$/;

/** Tam, maskesiz bir e-posta mı? Maske karakterleri (* ve •) içeren değerler reddedilir. */
export function isUsableEmail(email: string | null | undefined): boolean {
  const v = String(email ?? "").trim();
  return v.length > 0 && v.length <= 254 && EMAIL_RE.test(v);
}

export function mailtoSubject(lang: "tr" | "en"): string {
  return SUBJECT[lang];
}

/**
 * mailto bağlantısı. Adres ya da gövde uygun değilse null döner (çağıran yalnız panoya kopyala sunar).
 * Satır sonları %0D%0A olur; alıcı yerel kısmı encodeURIComponent, "@" korunur.
 */
export function mailtoHref(email: string | null | undefined, draft: MailDraftParts): string | null {
  if (!isUsableEmail(email)) return null;
  if (draft.text.length > MAILTO_BODY_MAX) return null;
  const to = encodeURIComponent(String(email).trim()).replace("%40", "@");
  const subject = encodeURIComponent(mailtoSubject(draft.lang));
  const body = encodeURIComponent(draft.text.replace(/\r?\n/g, "\r\n"));
  return `mailto:${to}?subject=${subject}&body=${body}`;
}

/** Panoya kopyalanan metin: başlık satırları (Kime/Konu, TR; To/Subject, EN), boş satır, gövde. */
export function copyDraftText(email: string | null | undefined, draft: MailDraftParts): string {
  const [toLabel, subjectLabel] = draft.lang === "tr" ? ["Kime", "Konu"] : ["To", "Subject"];
  const to = String(email ?? "").trim() || "-";
  return [`${toLabel}: ${to}`, `${subjectLabel}: ${mailtoSubject(draft.lang)}`, "", draft.text].join("\n");
}
