import { useCallback, useMemo, useState } from "react";
import { usePreferences } from "../i18n/context";
import { DeploymentQueuePanel, useDeploymentQueueState } from "../clientarea/deployments/deployment-queue";
import { queueAttention } from "../clientarea/deployments/queue-state";

const SEEN_KEY = "deployvera_admin_queue_seen";

const copy = {
  title: { tr: "Dağıtım kuyruğu", en: "Deployment queue", de: "Deployment-Warteschlange", fr: "File de déploiement", zh: "部署队列" },
  builds: { tr: () => "derleme", en: (n: number) => (n === 1 ? "build" : "builds"), de: (n: number) => (n === 1 ? "Build" : "Builds"), fr: (n: number) => (n === 1 ? "build" : "builds"), zh: () => "个构建" },
  failed: { tr: "başarısız", en: "failed", de: "fehlgeschlagen", fr: "en échec", zh: "个失败" },
  stuck: { tr: "20 dk'dan uzun sürüyor", en: "running for 20+ min", de: "läuft seit über 20 Min.", fr: "en cours depuis plus de 20 min", zh: "已运行超过 20 分钟" },
};

function readSeen(): number {
  if (typeof window === "undefined") return 0;
  return Number(window.localStorage.getItem(SEEN_KEY)) || 0;
}

/**
 * Üst çubuktaki kuyruk çipi. Çalışan derleme yoksa ve görülmemiş yeni bir hata da yoksa hiç
 * görünmez; takılan derlemede sarı, son 30 dakikadaki başarısız derlemede kırmızı olur.
 * Kuyruk açılıp kapatılınca o ana kadarki hatalar görülmüş sayılır.
 */
export function AdminQueueChip() {
  const { lang, pick } = usePreferences();
  const state = useDeploymentQueueState(true);
  const [seenAt, setSeenAt] = useState(readSeen);
  const attention = useMemo(() => queueAttention(state.data ?? [], Date.now(), seenAt), [state.data, seenAt]);
  const markSeen = useCallback(() => {
    const now = Date.now();
    window.localStorage.setItem(SEEN_KEY, String(now));
    setSeenAt(now);
  }, []);

  const count = attention ? attention.active || attention.failed : 0;
  const word = attention ? (attention.active ? copy.builds[lang](attention.active) : pick(copy.failed)) : "";
  const label = attention ? `${count} ${word}` : "";
  const details = attention
    ? [label, attention.active && attention.failed ? `${attention.failed} ${pick(copy.failed)}` : "", attention.stuck ? `${attention.stuck} ${pick(copy.stuck)}` : ""].filter(Boolean).join(" · ")
    : "";

  return (
    <DeploymentQueuePanel
      state={state}
      admin
      placement="compact"
      hidden={!attention}
      onClose={markSeen}
      trigger={({ ref, expanded, toggle, controls }) => (
        <button
          ref={ref}
          type="button"
          className="adm-queue-chip"
          data-tone={attention?.tone ?? "quiet"}
          onClick={toggle}
          aria-expanded={expanded}
          aria-controls={controls}
          aria-label={`${pick(copy.title)}: ${details}`}
          title={`${pick(copy.title)}: ${details}`}
        >
          <span className="adm-queue-chip-dot" aria-hidden="true" />
          <span className="adm-queue-chip-text">{count}<span className="adm-queue-chip-word"> {word}</span></span>
        </button>
      )}
    />
  );
}
