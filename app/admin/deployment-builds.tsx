import { useCallback, useEffect, useState } from "react";
import { api, type ApiBuild } from "../api/client";
import { DateText } from "../components/datetime";
import { formatDuration } from "../i18n/datetime";
import { usePreferences } from "../i18n/context";
import { LogOutput } from "../clientarea/deployments/log-output";

const tone: Record<string, string> = {
  cancelled: "text-panel-muted",
};

};

  const { pick, lang } = usePreferences();
  const [log, setLog] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const loadLog = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const result = await api.adminDeploymentBuild(deploymentId, build.id);
      // Yalnız React text child olarak çizilir; HTML yürütülmez.
      setLog(String(result.build.log || ""));
    } catch (error) {
      // Başarısız isteği effect'in sonsuz döngüde tekrar etmesini engeller;
      // liste yenilendiğinde bileşen yeniden oluşturulup tekrar denenebilir.
      setLog("");
    } finally {
      setLoading(false);
    }

  useEffect(() => {
    if (open && log === null && !loading) void loadLog();
  }, [open, log, loading, loadLog]);

  const status = labels[build.status] ? pick(labels[build.status]) : build.status;
  return (
    <div className="border-t border-panel-border first:border-t-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-panel-bg/60"
      >
        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </span>
        <span className="w-20 shrink-0 text-right text-xs text-fg">
          {build.durationSeconds === null ? "—" : formatDuration(build.durationSeconds, lang)}
        </span>
      </button>
      {open && (
            <span>{build.trigger}</span>
            {build.startedAt && <DateText value={build.startedAt} withTime />}
          </div>
          </LogOutput>
        </div>
      )}
    </div>
  );
}

export function AdminDeploymentBuilds({ deploymentId }: { deploymentId: string }) {
  const { pick } = usePreferences();

  return (
    <div className="border-t border-panel-border">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <div>
          </div>
        </div>
      </div>
    </div>
  );
}
