import { useCallback, useState } from "react";
import { Terminal } from "lucide-react";
import { api } from "../api/client";
import { usePreferences } from "../i18n/context";
import { DatabaseLogPanel, databaseLogCopy } from "../clientarea/databases/database-logs";

export function AdminDatabaseLogs({ id }: { id?: string }) {
  const { pick } = usePreferences();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const load = useCallback(() => id ? api.adminManagedDatabaseLogs(id) : api.adminPlatformDatabaseLogs(), [id]);
  return <div>{!open && <button type="button" className="mt-2 inline-flex items-center gap-1.5 text-xs font-normal text-accent" onClick={() => setOpen(true)}><Terminal size={13} />{pick(databaseLogCopy.title)}</button>}{open && <DatabaseLogPanel load={load} onClose={close} />}</div>;
}
