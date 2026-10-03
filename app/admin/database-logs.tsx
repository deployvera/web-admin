import { useCallback, useState } from "react";
import { Terminal } from "lucide-react";
import { api } from "../api/client";
import { usePreferences } from "../i18n/context";
import { DatabaseLogPanel, databaseLogCopy } from "../clientarea/databases/database-logs";

export function AdminDatabaseLogs({ id }: { id?: string }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
}
