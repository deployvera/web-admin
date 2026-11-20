import { useEffect, useState } from "react";
import { Mail, Send, FlaskConical, Save, Languages } from "lucide-react";
import { adminActionIntent, api, HostingApiError, type NewsletterKind } from "../api/client";
import { apiMessage, type ApiMessage } from "../api/errors";
import { useApi } from "../api/use-api";
import { Card, PageHeader } from "../clientarea/ui";
import { confirmAction } from "../components/confirmation-dialog";
import { usePreferences } from "../i18n/context";
import { mergeTranslations, pickSource, translationTargets } from "./newsletter-translate";
import { isReauthCancelled, useReauth } from "./use-reauth";

const LANGS = ["tr", "en", "de", "fr", "zh"] as const;
type Lang = (typeof LANGS)[number];
type Texts = Record<Lang, { subject: string; body: string }>;
const empty = (): Texts => ({ tr: { subject: "", body: "" }, en: { subject: "", body: "" }, de: { subject: "", body: "" }, fr: { subject: "", body: "" }, zh: { subject: "", body: "" } });

const copy = {
  tr: {
    title: "Bülten", desc: "Tek metin, her alıcıya kendi dilinde. Türkçe ve İngilizce zorunludur; boş bırakılan dilde alıcı İngilizce alır.",
    kind: "Gönderim türü", notice: "Bilgilendirme / özel gün (ticari değil)", noticeHelp: "Aboneler + doğrulanmış aktif hesaplar. Reklam, indirim ve satış bağlantısı içermemelidir.",
    marketing: "Pazarlama", marketingHelp: "Yalnızca e-posta almayı kabul eden aboneler.",
    audience: "Alıcı sayısı", subject: "Konu", body: "Mesaj (paragraflar boş satırla ayrılır)", save: "Taslağı kaydet", test: "Test gönder (kendi adresime)", send: "Gönder",
    saved: "Taslak kaydedildi. Şimdi test gönderebilir ya da gönderebilirsiniz.", sentOnce: "Bu metin gönderildi / gönderiliyor. Aşağıdaki Gönderimler listesinden takip edin; aynı metin tekrar gönderilemez.", saveFirst: "Önce taslağı kaydedin.", status: { DRAFT: "Taslak", SENDING: "Gönderiliyor", SENT: "Tamamlandı", CANCELLED: "Durduruldu" }, stop: "Durdur", resume: "Devam ettir", stopConfirm: "Gönderim durdurulsun mu? Daha sonra kaldığı yerden devam ettirebilirsiniz.", resumeConfirm: "Gönderim kaldığı yerden devam etsin mi? Zaten ulaşılan adreslere tekrar gönderilmez.", stopped: "Gönderim durduruldu.", resumed: "Gönderim devam ediyor.", tested: "Test e-postası yöneticinin kendi adresine gönderildi.", sending: "Gönderim başladı.", dirty: "Metinde değişiklik var; önce taslağı yeniden kaydedin.",
    confirm: (n: number) => `${n} kişiye gönderilecek. Bu işlem geri alınamaz. Devam edilsin mi?`, history: "Gönderimler", none: "Henüz gönderim yok.",
    translate: "Diğer dillere çevir", translating: "Çevriliyor…", overwrite: "Dolu dillerin üzerine de yaz", translated: "Makine çevirisi; göndermeden önce gözden geçir.", nothingToTranslate: "Çevrilecek metin ya da boş hedef dil yok.",
    translateErrors: { TRANSLATION_NOT_CONFIGURED: "Çeviri yapılandırılmamış (DEEPL_API_KEY eksik).", TRANSLATION_QUOTA_EXCEEDED: "DeepL çeviri kotası doldu.", TRANSLATION_BUSY: "DeepL şu an çok istek alıyor; biraz sonra tekrar deneyin.", TRANSLATION_FAILED: "Çeviri yapılamadı." } as Record<string, string>,
    sent: "gönderildi", failed: "başarısız", template: "Ödeme duyurusu taslağını yükle", deleteBtn: "Sil", deleteConfirm: "Bu gönderim kaydı kalıcı olarak silinsin mi?", deleted: "Gönderim kaydı silindi.", unsub: "Her e-postada abonelikten çıkma bağlantısı bulunur; çıkanlar bir daha alıcı olmaz.",
  },
  en: {
    title: "Newsletter", desc: "One message, delivered in each recipient’s own language. Turkish and English are required; recipients of an empty language receive English.",
    kind: "Type", notice: "Notice / special day (non-promotional)", noticeHelp: "Subscribers + verified active accounts. Must not contain ads, discounts or sales links.",
    marketing: "Marketing", marketingHelp: "Only subscribers who opted in to e-mail.",
    audience: "Recipients", subject: "Subject", body: "Message (separate paragraphs with a blank line)", save: "Save draft", test: "Send test (to my address)", send: "Send",
    saved: "Draft saved. You can now send a test or send it.", sentOnce: "This text was sent / is being sent. Follow it in the Sends list below; the same text cannot be sent again.", saveFirst: "Save the draft first.", status: { DRAFT: "Draft", SENDING: "Sending", SENT: "Done", CANCELLED: "Stopped" }, stop: "Stop", resume: "Resume", stopConfirm: "Stop this send? You can resume it later where it left off.", resumeConfirm: "Resume this send where it left off? Addresses already reached will not be mailed again.", stopped: "Send stopped.", resumed: "Send resumed.", tested: "Test e-mail sent to your own admin address.", sending: "Sending started.", dirty: "The text changed; save the draft again first.",
    confirm: (n: number) => `This will be sent to ${n} people and cannot be undone. Continue?`, history: "Sends", none: "No sends yet.",
    translate: "Translate to other languages", translating: "Translating…", overwrite: "Also overwrite filled languages", translated: "Machine translation; review before sending.", nothingToTranslate: "No source text or no empty target language to translate.",
    translateErrors: { TRANSLATION_NOT_CONFIGURED: "Translation is not configured (DEEPL_API_KEY missing).", TRANSLATION_QUOTA_EXCEEDED: "DeepL translation quota is used up.", TRANSLATION_BUSY: "DeepL is rate limiting; try again shortly.", TRANSLATION_FAILED: "Translation failed." } as Record<string, string>,
    sent: "sent", failed: "failed", template: "Load payment announcement draft", deleteBtn: "Delete", deleteConfirm: "Delete this send record permanently?", deleted: "Send record deleted.", unsub: "Every e-mail carries an unsubscribe link; people who unsubscribe are never mailed again.",
  },
} as const;

const paddleAnnouncement = (): Texts => ({
  tr: {
    subject: "DeployVera ödeme altyapısı güncellendi: Artık küresel kart ve Apple/Google Pay destekli",
    body: "Merhaba,\n\nDeployVera'da ödeme altyapımızı Paddle ile güncelledik. Artık yurt içi ve yurt dışı banka/kredi kartlarının yanı sıra desteklenen bölgelerde Apple Pay ve Google Pay ile de abonelik ve fatura ödemelerinizi tamamlayabilirsiniz.\n\nTüm fiyatlara KDV ve yerel vergiler dahildir; ödemeniz onaylandığında resmi faturanız e-posta ile iletilir ve hizmetiniz otomatik olarak etkinleşir.\n\nTeşekkürler,\nDeployVera ekibi",
  },
  en: {
    subject: "DeployVera billing updated: Global cards, tax-inclusive pricing & instant invoices",
    body: "Hello,\n\nWe have upgraded DeployVera's billing infrastructure with Paddle. You can now pay for subscriptions and invoices worldwide using credit/debit cards as well as Apple Pay and Google Pay in supported regions.\n\nAll listed prices include applicable taxes (VAT/GST), and as soon as your payment completes, your official invoice PDF is emailed automatically and your service activates immediately.\n\nThank you,\nThe DeployVera team",
  },
  de: { subject: "", body: "" },
  fr: { subject: "", body: "" },
  zh: { subject: "", body: "" },
});

export default function AdminNewsletter() {
  const { lang, t } = usePreferences();
  const c = lang === "tr" ? copy.tr : copy.en;
  const { ensureReauth } = useReauth();
  const [kind, setKind] = useState<NewsletterKind>("NOTICE");
  const [texts, setTexts] = useState<Texts>(empty);
  const [active, setActive] = useState<Lang>("tr");
  const [draftId, setDraftId] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [sentKey, setSentKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [overwrite, setOverwrite] = useState(false);
  const [translateError, setTranslateError] = useState("");
  const [info, setInfo] = useState("");
  const [error, setError] = useState<ApiMessage | null>(null);
  const audience = useApi(() => api.adminNewsletterAudience(kind), [kind]);
  const campaigns = useApi(() => api.adminNewsletterCampaigns(), []);

  const ready = Boolean(texts.tr.subject.trim() && texts.tr.body.trim() && texts.en.subject.trim() && texts.en.body.trim());
  const sending = campaigns.data?.campaigns.some(item => item.status === "SENDING");
  useEffect(() => {
    if (!sending) return;
    const timer = window.setInterval(() => void campaigns.refresh(), 10000);
    return () => window.clearInterval(timer);
  }, [sending, campaigns]);

  const edit = (language: Lang, field: "subject" | "body", value: string) => {
    setTexts(current => ({ ...current, [language]: { ...current[language], [field]: value } }));
    setInfo("");
  };
  const payload = () => ({
    kind,
    subjects: Object.fromEntries(LANGS.filter(l => texts[l].subject.trim()).map(l => [l, texts[l].subject.trim()])),
    bodies: Object.fromEntries(LANGS.filter(l => texts[l].body.trim()).map(l => [l, texts[l].body.trim()])),
  });
  const currentKey = JSON.stringify(payload());
  const dirty = Boolean(draftId) && currentKey !== savedKey;
  const alreadySent = currentKey === sentKey;
  const canAct = Boolean(draftId) && !dirty && !alreadySent;
  const run = async (action: () => Promise<void>) => {
    setBusy(true); setError(null); setInfo("");
    try { await action(); } catch (caught) { if (!isReauthCancelled(caught)) setError(apiMessage(caught)); } finally { setBusy(false); }
  };

  const translate = async () => {
    setError(null); setInfo(""); setTranslateError("");
    const source = pickSource(texts, active, LANGS);
    const targets = source ? translationTargets(texts, source, LANGS, overwrite) : [];
    if (!source || !targets.length) { setInfo(c.nothingToTranslate); return; }
    setTranslating(true);
    try {
      const { translations } = await api.adminTranslateNewsletter({ sourceLang: source, subject: texts[source].subject.trim(), body: texts[source].body, targets });
      setTexts(current => mergeTranslations(current, translations, targets));
      setInfo(c.translated);
    } catch (caught) {
      const code = caught instanceof HostingApiError ? caught.code : undefined;
      if (code && c.translateErrors[code]) setTranslateError(c.translateErrors[code]);
      else setError(apiMessage(caught));
    } finally { setTranslating(false); }
  };

  const save = () => run(async () => {
    const { campaign } = await api.adminCreateNewsletterCampaign(payload());
    setDraftId(campaign.id); setSavedKey(currentKey); setInfo(c.saved); void campaigns.refresh();
  });
  const test = () => run(async () => {
    if (!canAct || !draftId) return;
    await ensureReauth(adminActionIntent.newsletterTest(draftId));
    await api.adminTestNewsletterCampaign(draftId, active);
    setInfo(c.tested);
  });
  const act = (id: string, kindOfAction: "stop" | "resume" | "delete") => run(async () => {
    const promptText = kindOfAction === "stop"
      ? c.stopConfirm
      : kindOfAction === "delete"
        ? c.deleteConfirm
        : c.resumeConfirm;
    if (!(await confirmAction(promptText))) return;
    if (kindOfAction === "stop") {
      await ensureReauth(adminActionIntent.newsletterCancel(id));
      await api.adminCancelNewsletterCampaign(id);
      setInfo(c.stopped);
    } else if (kindOfAction === "delete") {
      await ensureReauth(adminActionIntent.newsletterDelete(id));
      await api.adminDeleteNewsletterCampaign(id);
      setInfo(c.deleted);
    } else {
      await ensureReauth(adminActionIntent.newsletterSend(id));
      await api.adminSendNewsletterCampaign(id);
      setInfo(c.resumed);
    }
    void campaigns.refresh();
  });
  const send = () => run(async () => {
    if (!canAct || !draftId) return;
    const total = audience.data?.total ?? 0;
    if (!(await confirmAction(c.confirm(total)))) return;
    await ensureReauth(adminActionIntent.newsletterSend(draftId));
    await api.adminSendNewsletterCampaign(draftId);
    setSentKey(currentKey); setDraftId(null); setSavedKey(null);
    setInfo(`${c.sending} (${total})`); void campaigns.refresh();
  });

  const field = "mt-1 w-full rounded-xl border border-panel-border bg-panel-bg px-3 py-2 text-sm text-fg outline-none focus:border-accent";
  return (
    <div className="space-y-6">
      <PageHeader title={c.title} description={c.desc}
        action={<button type="button" onClick={() => { setTexts(paddleAnnouncement()); setKind("NOTICE"); setActive("tr"); }} className="nv-btn nv-btn-ghost">{c.template}</button>} />

      <Card className="space-y-5 p-5 sm:p-6">
        <fieldset>
          <legend className="text-sm font-semibold text-fg">{c.kind}</legend>
          {([["NOTICE", c.notice, c.noticeHelp], ["MARKETING", c.marketing, c.marketingHelp]] as const).map(([value, label, help]) => (
            <label key={value} className="mt-2 flex cursor-pointer items-start gap-3 text-sm text-fg">
              <input type="radio" name="kind" checked={kind === value} onChange={() => setKind(value)} className="mt-1" />
              <span><span className="font-medium">{label}</span><span className="block text-xs text-panel-muted">{help}</span></span>
            </label>
          ))}
        </fieldset>

        <p className="text-sm text-fg">
          <Mail size={14} className="mr-1 inline" aria-hidden="true" />{c.audience}: <strong>{audience.data?.total ?? "…"}</strong>
          {audience.data && <span className="ml-2 text-xs text-panel-muted">{LANGS.map(l => `${l.toUpperCase()} ${audience.data!.rows.filter(r => r.language === l).reduce((n, r) => n + r.count, 0)}`).join(" · ")}</span>}
        </p>

        <div role="tablist" className="flex flex-wrap gap-2">
          {LANGS.map(l => (
            <button key={l} role="tab" aria-selected={active === l} type="button" onClick={() => setActive(l)}
              className={`adm-btn ${active === l ? "adm-btn-active" : ""}`}>
              {l.toUpperCase()}{(l === "tr" || l === "en") ? " *" : ""}{texts[l].subject && texts[l].body ? " ✓" : ""}
            </button>
          ))}
        </div>
        <div>
          <label className="block text-xs font-medium text-panel-muted">{c.subject}
            <input className={field} maxLength={150} value={texts[active].subject} onChange={e => edit(active, "subject", e.target.value)} />
          </label>
          <label className="mt-3 block text-xs font-medium text-panel-muted">{c.body}
            <textarea className={`${field} min-h-48`} maxLength={5000} value={texts[active].body} onChange={e => edit(active, "body", e.target.value)} />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => void translate()} disabled={busy || translating} className="nv-btn nv-btn-ghost"><Languages size={14} />{translating ? c.translating : c.translate}</button>
          <label className="flex items-center gap-2 text-xs text-panel-muted">
            <input type="checkbox" checked={overwrite} onChange={e => setOverwrite(e.target.checked)} />{c.overwrite}
          </label>
        </div>

        <p className="text-xs text-panel-muted">{c.unsub}</p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => void save()} disabled={busy || translating || !ready || (Boolean(draftId) && !dirty) || alreadySent} className="nv-btn nv-btn-ghost"><Save size={14} />{c.save}</button>
          <button type="button" onClick={() => void test()} disabled={busy || !canAct} className="nv-btn nv-btn-ghost"><FlaskConical size={14} />{c.test} ({active.toUpperCase()})</button>
          <button type="button" onClick={() => void send()} disabled={busy || !canAct} className="nv-btn nv-btn-primary"><Send size={14} />{c.send}</button>
        </div>
        {ready && <p className="text-xs text-panel-muted">{alreadySent ? c.sentOnce : dirty ? c.dirty : !draftId ? c.saveFirst : ""}</p>}
        <div aria-live="polite" className="min-h-5 text-xs">
          {info && <span className="text-success">{info}</span>}
          {translateError && <span className="text-danger">{translateError}</span>}
          {error && <span className="text-danger">{t(error.key, error.vars)}{error.code ? ` (${error.code})` : ""}</span>}
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-fg">{c.history}</h2>
        {campaigns.data?.campaigns.length ? (
          <ul className="mt-3 divide-y divide-panel-border text-sm">
            {campaigns.data.campaigns.map(item => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0 truncate text-fg">{item.subjects.tr || item.subjects.en}</span>
                <span className="flex flex-wrap items-center gap-2 text-xs text-panel-muted">
                  <span>{item.kind} · <strong className="text-fg">{c.status[item.status]}</strong> · {item.sent} {c.sent}{item.failed ? ` · ${item.failed} ${c.failed}` : ""} · {new Date(item.created_at).toLocaleString(lang === "tr" ? "tr-TR" : "en-GB")}</span>
                  {item.status === "SENDING" && <button type="button" disabled={busy} onClick={() => void act(item.id, "stop")} className="rounded-full border border-panel-border px-3 py-1 font-semibold text-fg hover:bg-panel-hover disabled:opacity-50">{c.stop}</button>}
                  {(item.status === "CANCELLED" || (item.status === "SENDING" && !item.running)) && <button type="button" disabled={busy} onClick={() => void act(item.id, "resume")} className="rounded-full bg-brand px-3 py-1 font-semibold text-brand-ink hover:bg-brand-dark disabled:opacity-50">{c.resume}</button>}
                  {(!item.running || item.status !== "SENDING") && <button type="button" disabled={busy} onClick={() => void act(item.id, "delete")} className="rounded-full border border-red-500/40 px-3 py-1 font-semibold text-red-400 hover:bg-red-500/15 disabled:opacity-50">{c.deleteBtn}</button>}
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-xs text-panel-muted">{c.none}</p>}
      </Card>
    </div>
  );
}
