import { apiMessage, type ApiMessage } from "../api/errors";
import { usePreferences } from "../i18n/context";
import { DateText } from "../components/datetime";

const STATUS_TONES: Record<string, string> = {
};

  const { t } = usePreferences();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<ApiMessage | null>(null);


  const toggleStatus = async (user: AdminUser) => {
    const next = user.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    setBusy(user.id);
    setError(null);
    try {
      await api.adminSetUserStatus(user.id, next);
      await state.reload();
    } catch (caught) {
      setError(apiMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  return (
      <PageHeader
        title={t("ad.users")}
        action={<RefreshButton onRefresh={state.reload} lastLoadedAt={state.lastLoadedAt} />}
      />



      <AsyncSection state={state}>
        )}
      </AsyncSection>
    </div>
  );
}
