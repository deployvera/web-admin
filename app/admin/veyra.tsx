import { Bot, ExternalLink, RefreshCw } from "lucide-react";
import { api } from "../api/client";
import { useApi } from "../api/use-api";
import { apiMessage, type ApiMessage } from "../api/errors";
import { Card, PageHeader } from "../clientarea/ui";
import { usePreferences } from "../i18n/context";
import { veyraCopy as copy } from "./veyra";

export default function AdminVeyra() {
  const { pick, lang } = usePreferences();
  const status = useApi(() => api.adminVeyraStatus(), []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiMessage | string | null>(null);

    setBusy(true);
    setError(null);
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    try {
      const { url } = await api.adminVeyraOpen();
      if (!tab) {
        setError(pick(copy.popup));
        return;
      }
      tab.location.href = url;
    } catch (caught) {
      tab?.close();
    }
  };

  const when = (value: string | null) => (value ? new Date(value).toLocaleString(lang) : pick(copy.never));

  return (
      <PageHeader
        title={pick(copy.title)}
        description={pick(copy.lead)}
        action={
        }
      />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {typeof error === "string" ? error : pick(copy.failed)}
        </p>
      )}
          </div>
        </div>
    </div>
  );
}
