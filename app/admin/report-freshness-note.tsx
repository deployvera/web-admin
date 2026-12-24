import { usePreferences } from "../i18n/context";
import { freshnessNote, type ReportFreshness } from "./report-freshness";

/** Önbellekten gelen yönetici raporunun yaşını gösteren satır; veri tazeyse hiçbir şey çizmez. */
export function ReportFreshnessNote({
  freshness,
  minAgeMinutes,
  className = "",
}: {
  freshness: ReportFreshness;
  minAgeMinutes?: number;
  className?: string;
}) {
  const { lang } = usePreferences();
  const text = freshnessNote(freshness, Date.now(), lang, { minAgeMinutes });
  if (!text) return null;
  return (
    <p role="status" className={`text-xs text-panel-muted ${className}`.trim()}>
      {text}
    </p>
  );
}
