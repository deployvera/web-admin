import { api, type AdminDeployment } from "../api/client";
import { useApi, usePolling } from "../api/use-api";
import { DateText, TimeAgo } from "../components/datetime";
import { usePreferences } from "../i18n/context";
import { Card, PageHeader, AsyncSection, EmptyState, RefreshButton } from "../clientarea/ui";
import { DeployStatus, isTransitional } from "../clientarea/deployments/status";

export default function AdminDeployments() {


  return (

      </div>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
                <caption className="sr-only">{t("ad.deployments")}</caption>
                <thead>
                  </tr>
                </thead>
                <tbody>
                          </span>
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </AsyncSection>
    </div>
  );
}
