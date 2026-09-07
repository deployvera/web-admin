import { useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, Send } from "lucide-react";
import { apiMessage, type ApiMessage } from "../api/errors";
import { useApi } from "../api/use-api";
import { usePreferences } from "../i18n/context";
import { DateText } from "../components/datetime";
import { Card, StatusBadge, AsyncSection } from "../clientarea/ui";


export default function AdminTicketDetail() {
  const { id = "" } = useParams();
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiMessage | null>(null);

}
