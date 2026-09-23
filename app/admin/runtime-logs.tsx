import { Radio, RefreshCw, Terminal } from "lucide-react";
import { api } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { LogOutput } from "../clientarea/deployments/log-output";
import { usePreferences } from "../i18n/context";

const copy = {
};

function unwrapLogs(value: { logs?: string } | string) {
  return typeof value === "string" ? value : value?.logs ?? "";
}

export function AdminRuntimeLogs({ deploymentId }: { deploymentId: string }) {
  const { pick, lang } = usePreferences();
  const state = useApi(async () => {

  // Açık terminal gerçek zamanlı operasyon görünümü olarak kullanılır.
  // Arka plan sekmesinde usePolling otomatik olarak istek göndermeyi keser.

  return (
        <div className="flex min-w-0 items-start gap-2.5">
            <Terminal size={15} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
                <Radio size={10} className="animate-pulse" />{pick(copy.live)}
              </span>
            </div>
          </div>
        </div>
          {state.lastLoadedAt && (
            <span>{pick(copy.updated)}: {new Date(state.lastLoadedAt).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
          )}
          <button
            type="button"
            onClick={() => void state.reload()}
            disabled={state.loading}
          >
            <RefreshCw size={13} className={state.loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>
      </LogOutput>
    </section>
  );
}
