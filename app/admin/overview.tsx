import { Link } from "react-router";
import { useApi, usePolling } from "../api/use-api";
import { formatPrice } from "../data/plans";
import { usePreferences } from "../i18n/context";
import { internalMode } from "../lib/internal-mode";

/** bigint ve NUMERIC alanlar API'de metin döner. */
const num = (value: string | null | undefined) => Number(value ?? 0) || 0;


};



  return (
    </Card>
  );
}

export default function AdminOverview() {
  const { t, lang, pick } = usePreferences();

  };

  return (
      <PageHeader
        title={t("ad.overview")}
        description=""
      />

      <AsyncSection state={state}>



      </AsyncSection>
    </div>
  );
}
