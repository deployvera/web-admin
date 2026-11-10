import { useEffect, useState } from "react";
import { apiMessage, type ApiMessage } from "../api/errors";
import { useApi } from "../api/use-api";
import { Card, PageHeader } from "../clientarea/ui";
import { confirmAction } from "../components/confirmation-dialog";
import { usePreferences } from "../i18n/context";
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
    confirm: (n: number) => `${n} kişiye gönderilecek. Bu işlem geri alınamaz. Devam edilsin mi?`, history: "Gönderimler", none: "Henüz gönderim yok.",
  },
  en: {
    title: "Newsletter", desc: "One message, delivered in each recipient’s own language. Turkish and English are required; recipients of an empty language receive English.",
    kind: "Type", notice: "Notice / special day (non-promotional)", noticeHelp: "Subscribers + verified active accounts. Must not contain ads, discounts or sales links.",
    marketing: "Marketing", marketingHelp: "Only subscribers who opted in to e-mail.",
    audience: "Recipients", subject: "Subject", body: "Message (separate paragraphs with a blank line)", save: "Save draft", test: "Send test (to my address)", send: "Send",
    confirm: (n: number) => `This will be sent to ${n} people and cannot be undone. Continue?`, history: "Sends", none: "No sends yet.",
  },
} as const;

});

export default function AdminNewsletter() {
  const { lang, t } = usePreferences();
  const c = lang === "tr" ? copy.tr : copy.en;
  const { ensureReauth } = useReauth();
  const [kind, setKind] = useState<NewsletterKind>("NOTICE");
  const [texts, setTexts] = useState<Texts>(empty);
  const [active, setActive] = useState<Lang>("tr");
  const [draftId, setDraftId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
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
  const run = async (action: () => Promise<void>) => {
    setBusy(true); setError(null); setInfo("");
    try { await action(); } catch (caught) { if (!isReauthCancelled(caught)) setError(apiMessage(caught)); } finally { setBusy(false); }
  };

  const save = () => run(async () => {
    const { campaign } = await api.adminCreateNewsletterCampaign(payload());
  });
  const test = () => run(async () => {
    await ensureReauth(adminActionIntent.newsletterTest(draftId));
    await api.adminTestNewsletterCampaign(draftId, active);
    setInfo(c.tested);
  });
  const send = () => run(async () => {
    const total = audience.data?.total ?? 0;
    if (!(await confirmAction(c.confirm(total)))) return;
    await ensureReauth(adminActionIntent.newsletterSend(draftId));
    await api.adminSendNewsletterCampaign(draftId);
  });

  return (
    <div className="space-y-6">
      <PageHeader title={c.title} description={c.desc}

      <Card className="space-y-5 p-5 sm:p-6">
        <fieldset>
          <legend className="text-sm font-semibold text-fg">{c.kind}</legend>
          {([["NOTICE", c.notice, c.noticeHelp], ["MARKETING", c.marketing, c.marketingHelp]] as const).map(([value, label, help]) => (
            <label key={value} className="mt-2 flex cursor-pointer items-start gap-3 text-sm text-fg">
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

        <p className="text-xs text-panel-muted">{c.unsub}</p>
        <div className="flex flex-wrap items-center gap-3">
        </div>
        <div aria-live="polite" className="min-h-5 text-xs">
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-fg">{c.history}</h2>
        {campaigns.data?.campaigns.length ? (
          <ul className="mt-3 divide-y divide-panel-border text-sm">
            {campaigns.data.campaigns.map(item => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0 truncate text-fg">{item.subjects.tr || item.subjects.en}</span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-xs text-panel-muted">{c.none}</p>}
      </Card>
    </div>
  );
}
