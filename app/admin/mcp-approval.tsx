import { brandName } from "../lib/brand";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { CheckCircle2, Clock3, ShieldAlert, XCircle } from "lucide-react";
import { adminActionIntent, api, HostingApiError } from "../api/client";
import { apiMessage } from "../api/errors";
import { useApi } from "../api/use-api";
import { usePreferences } from "../i18n/context";
import { DateText } from "../components/datetime";
import { Card, AsyncSection } from "../clientarea/ui";
import { isReauthCancelled, useReauth } from "./use-reauth";
import {
  canDecide, formatCountdown, isKnownMcpAction, type ApprovalState, isMcpApprovalId, mcpActionInfo, mcpApprovalCopy as copy,
  mcpApprovalState, offerDisplay, replyMessage, type AdminMcpApproval,
} from "./mcp-approval";

export function meta() {
  return [{ title: brandName() }, { name: "robots", content: "noindex, nofollow" }];
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 text-xs">
      <dt className="shrink-0 text-panel-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right text-fg">{children}</dd>
    </div>
  );
}

function Notice({ tone, title, text }: { tone: "ok" | "bad" | "muted"; title: string; text: string }) {
  const { pick } = usePreferences();
  const Icon = tone === "ok" ? CheckCircle2 : tone === "bad" ? XCircle : Clock3;
  const color = tone === "ok" ? "text-success" : tone === "bad" ? "text-danger" : "text-panel-muted";
  return (
    <div role="status" className="space-y-2">
      <div className="flex items-center gap-2.5">
        <Icon size={18} className={color} aria-hidden="true" />
        <h1 className="text-base font-semibold text-fg">{title}</h1>
      </div>
      <p className="text-sm text-panel-muted">{text}</p>
      <p className="pt-2 text-xs">
        <Link to="/tiramisu" className="text-fg-muted underline">{pick(copy.backToAdmin)}</Link>
      </p>
    </div>
  );
}

function ApprovalView({ approval }: { approval: AdminMcpApproval }) {
  const { pick, t } = usePreferences();
  const { ensureReauth } = useReauth();
  const [now, setNow] = useState(() => Date.now());
  const [override, setOverride] = useState<ApprovalState | null>(null);
  const [busy, setBusy] = useState<"approve" | "deny" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const state = mcpApprovalState(approval, override, now);
  const info = mcpActionInfo(approval.action);
  const message = replyMessage(approval);
  const offer = offerDisplay(approval);

  const decide = async (decision: "approve" | "deny") => {
    setBusy(decision);
    setError(null);
    try {
      await ensureReauth(decision === "approve"
        ? adminActionIntent.mcpApprovalApprove(approval.id)
        : adminActionIntent.mcpApprovalDeny(approval.id));
      await api.adminMcpApprovalDecide(approval.id, decision);
      setOverride(decision === "approve" ? "approved" : "denied");
    } catch (caught) {
      if (isReauthCancelled(caught)) return;
      const code = caught instanceof HostingApiError ? caught.code : undefined;
      if (code === "APPROVAL_EXPIRED") setOverride("expired");
      else if (code === "APPROVAL_NOT_PENDING") setOverride("used");
      else {
        const mapped = apiMessage(caught);
        setError(mapped.code === "UNEXPECTED_ERROR" ? pick(copy.failed) : t(mapped.key, mapped.vars));
      }
    } finally {
      setBusy(null);
    }
  };

  if (state === "approved") return <Notice tone="ok" title={pick(copy.approvedTitle)} text={pick(copy.approvedText)} />;
  if (state === "denied") return <Notice tone="bad" title={pick(copy.deniedTitle)} text={pick(copy.deniedText)} />;
  if (state === "expired") return <Notice tone="muted" title={pick(copy.expiredTitle)} text={pick(copy.expiredText)} />;
  if (state === "used") return <Notice tone="muted" title={pick(copy.usedTitle)} text={pick(copy.usedText)} />;

  const remaining = approval.expiresAt ? Date.parse(approval.expiresAt) - now : 0;
  const allowed = canDecide(approval, now);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-base font-semibold text-fg">{pick(copy.title)}</h1>
        <p className="mt-1 text-sm text-panel-muted">{pick(copy.intro)}</p>
      </div>
      <div className="rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-panel-muted">{pick(info.label)}</p>
        <p className="text-sm font-medium text-fg">{isKnownMcpAction(approval.action) ? approval.summary : pick(copy.unknownText)}</p>
        <p className="mt-1 text-xs text-panel-muted">{pick(info.description)}</p>
      </div>
      {message !== null && (
        <section aria-label={pick(copy.message)}>
          <p className="mb-1.5 flex items-baseline justify-between text-xs text-panel-muted">
            <span>{pick(copy.message)}</span>
            <span>{message.length} {pick(copy.characters)}</span>
          </p>
          <pre
            data-testid="mcp-reply-message"
            className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-panel-border bg-panel-bg p-3.5 font-sans text-sm leading-relaxed text-fg"
          >{message}</pre>
        </section>
      )}
      {offer && (
        <>
          {offer.sender && (
            <dl data-testid="mcp-offer-sender" className="divide-y divide-panel-border rounded-xl border border-panel-border bg-panel-bg px-3.5">
              <Row label={pick(copy.sender)}>{offer.sender.fromName} &lt;<span className="font-mono">{offer.sender.from}</span>&gt;</Row>
              <Row label={pick(copy.replyTo)}><span className="font-mono">{offer.sender.replyTo}</span></Row>
            </dl>
          )}
          <section aria-label={pick(copy.recipients)}>
            <p className="mb-1.5 flex items-baseline justify-between text-xs text-panel-muted">
              <span>{pick(copy.recipients)}</span>
              <span>{offer.recipients.length} {pick(copy.recipientsCount)}</span>
            </p>
            {offer.recipients.length === 0 ? (
              <p role="alert" className="text-xs text-danger">{pick(copy.noRecipients)}</p>
            ) : (
              <div data-testid="mcp-offer-recipients" className="max-h-56 overflow-auto rounded-xl border border-panel-border bg-panel-bg">
                <table className="w-full text-left text-xs">
                  <thead className="text-panel-muted">
                    <tr><th className="px-3 py-1.5 font-medium">E-mail</th><th className="px-3 py-1.5 font-medium">{pick(copy.language)}</th><th className="px-3 py-1.5 font-medium">{pick(copy.country)}</th></tr>
                  </thead>
                  <tbody className="divide-y divide-panel-border text-fg">
                    {offer.recipients.map((r, i) => (
                      <tr key={`${r.masked}-${i}`}><td className="px-3 py-1.5 font-mono">{r.masked}</td><td className="px-3 py-1.5 uppercase">{r.lang}</td><td className="px-3 py-1.5">{r.country ?? "-"}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {offer.skipped.length > 0 && (
              <p className="mt-1.5 text-xs text-panel-muted">{pick(copy.skipped)}: {offer.skipped.map(([reason, n]) => `${reason.replace(/_/g, " ")} ${n}`).join(", ")}</p>
            )}
          </section>
          <section aria-label={pick(copy.offerPreview)} className="space-y-3">
            <p className="text-xs text-panel-muted">{pick(copy.offerPreview)}</p>
            {offer.preview.map((p) => (
              <div key={p.lang}>
                <p className="mb-1 text-xs text-panel-muted"><span className="uppercase">{p.lang}</span> · {pick(copy.subjectLabel)}: <span className="text-fg">{p.subject}</span></p>
                <pre
                  data-testid={`mcp-offer-preview-${p.lang}`}
                  className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-panel-border bg-panel-bg p-3.5 font-sans text-sm leading-relaxed text-fg"
                >{p.text}</pre>
              </div>
            ))}
            <p className="text-[11px] text-panel-muted">{pick(copy.placeholderNote)}</p>
          </section>
        </>
      )}
      <dl className="divide-y divide-panel-border">
        <Row label={pick(copy.action)}>{pick(info.label)}</Row>
        <Row label={pick(copy.target)}><span className="font-mono">{approval.targetId}</span></Row>
        {approval.payload?.build_id && <Row label={pick(copy.buildId)}><span className="font-mono">{approval.payload.build_id}</span></Row>}
        {approval.createdAt && <Row label={pick(copy.requestedAt)}><DateText value={approval.createdAt} withTime /></Row>}
        <Row label={pick(copy.expiresIn)}><span role="timer" className="font-mono">{formatCountdown(remaining)}</span></Row>
      </dl>
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" disabled={busy !== null} onClick={() => void decide("deny")} className="adm-btn">
          {busy === "deny" ? pick(copy.working) : pick(copy.deny)}
        </button>
        <button type="button" disabled={busy !== null || !allowed} onClick={() => void decide("approve")} className="adm-btn adm-btn-primary">
          {busy === "approve" ? pick(copy.working) : pick(copy.approve)}
        </button>
      </div>
    </div>
  );
}

export default function AdminMcpApproval() {
  const { pick } = usePreferences();
  const { id = "" } = useParams();
  const valid = isMcpApprovalId(id);
  const state = useApi(
    () => (valid ? api.adminMcpApproval(id).then((result) => result.approval) : Promise.reject(new Error("invalid"))),
    [id],
  );
  return (
    <div className="mx-auto w-full max-w-xl">
      {!valid ? (
        <Card className="p-5 sm:p-6"><Notice tone="muted" title={pick(copy.notFoundTitle)} text={pick(copy.notFoundText)} /></Card>
      ) : (
        <AsyncSection state={state}>
          {(approval) => <Card className="p-5 sm:p-6"><ApprovalView approval={approval} /></Card>}
        </AsyncSection>
      )}
    </div>
  );
}
