import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  /*
   * Yönetim alanı. Adres bilinçli olarak tahmin edilmesi zor, ama bu bir
   * güvenlik önlemi DEĞİL — istemci paketini okuyan herkes bulur. Asıl
   * sınır API'deki rol denetimi; burada da yetkisiz ziyaretçiye 404
   * gösteriliyor ki adresin varlığı doğrulanmasın.
   */
  route("tiramisu", "admin/admin-layout.tsx", [
    index("admin/overview.tsx"),
    route("stats", "admin/stats.tsx"),
    route("users", "admin/users.tsx"),
    route("users/:id", "admin/user-detail.tsx"),
    route("users/:id/deployments", "admin/customer-deployment-manager.tsx"),
    route("plans", "admin/plans.tsx"),
    route("services", "admin/services.tsx"),
    route("databases", "admin/databases.tsx"),
    route("deployments", "admin/deployments.tsx"),
    route("deployments/:id", "admin/deployment-detail.tsx"),
    route("domains", "admin/domains.tsx"),
    route("invoices", "admin/invoices.tsx"),
    route("tickets", "admin/tickets.tsx"),
    route("tickets/:id", "admin/ticket-detail.tsx"),
    route("approve/:id", "admin/mcp-approval.tsx"),
    route("audit", "admin/audit.tsx"),
    route("logins", "admin/logins.tsx"),
    route("emails", "admin/emails.tsx"),
    route("abuse-signals", "admin/abuse-signals.tsx"),
    route("active-customers", "admin/active-customers.tsx"),
    route("resource-usage", "admin/resource-usage.tsx"),
    route("product-journey", "admin/product-journey.tsx"),
    route("audience", "admin/audience.tsx"),
    route("visitors", "admin/visitor-behavior.tsx"),
    route("mobile-devices", "admin/mobile-devices.tsx"),
    route("newsletter", "admin/newsletter.tsx"),
    route("veyra", "admin/veyra.tsx"),
    // Yalnız Internal derlemesinde menüde görünür; diğer derlemelerde admin-layout engeller.
    route("temporary-accounts", "admin/temporary-accounts.tsx"),
    route("pm2", "admin/pm2.tsx"),
    route("adopt", "admin/adopt.tsx"),
    route("public-apps", "admin/public-apps.tsx"),
    route("access", "admin/access.tsx"),
  ]),
] satisfies RouteConfig;
