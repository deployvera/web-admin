import { Link } from "react-router";
import { usePreferences } from "../i18n/context";
import { DateText } from "../components/datetime";
import { Card, PageHeader, AsyncSection, RefreshButton } from "../clientarea/ui";


const copy = {
};

};

}

  if (!entry.target_id) return null;
  if (entry.target_type === "user") return `/tiramisu/users/${entry.target_id}`;
  if (entry.target_type === "ticket") return `/tiramisu/tickets/${entry.target_id}`;
  return null;
}

}

}

export default function AdminAudit() {
  const { t, pick } = usePreferences();
    </AsyncSection>
  </div>;
}
