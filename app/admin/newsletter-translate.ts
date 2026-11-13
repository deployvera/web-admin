export type TranslateLang = "tr" | "en" | "de" | "fr" | "zh";
export type TranslateTexts = Record<TranslateLang, { subject: string; body: string }>;
export type Translations = Partial<Record<TranslateLang, { subject: string; body: string }>>;

const filled = (entry: { subject: string; body: string }) => Boolean(entry.subject.trim() && entry.body.trim());
const blank = (entry: { subject: string; body: string }) => !entry.subject.trim() && !entry.body.trim();

/** Source = the selected language when it has copy, otherwise the first filled language (tr first). */
export function pickSource(texts: TranslateTexts, active: TranslateLang, order: readonly TranslateLang[]): TranslateLang | null {
  if (filled(texts[active])) return active;
  return order.find(lang => filled(texts[lang])) ?? null;
}

/** Languages to translate into: empty ones, or every other language when overwrite is on. */
export function translationTargets(texts: TranslateTexts, source: TranslateLang, order: readonly TranslateLang[], overwrite: boolean): TranslateLang[] {
  return order.filter(lang => lang !== source && (overwrite || blank(texts[lang])));
}

/** Applies returned translations only to the requested targets; never touches other languages. */
export function mergeTranslations(texts: TranslateTexts, translations: Translations, targets: readonly TranslateLang[]): TranslateTexts {
  const next = { ...texts };
  for (const lang of targets) {
    const item = translations[lang];
    if (item && typeof item.subject === "string" && typeof item.body === "string") next[lang] = { subject: item.subject, body: item.body };
  }
  return next;
}
