/** Yönetim alanı "Veyra" sayfası: metinler (5 dil) ve API yanıt tipleri. */
export type { VeyraPlatformToken, VeyraAdminStatus } from "../shared/admin-types.ts";

export type Localized = { tr: string; en: string; de: string; fr: string; zh: string };

export const VEYRA_NAV_LABEL: Localized = {
  tr: "Veyra asistanı", en: "Veyra assistant", de: "Veyra-Assistent", fr: "Assistant Veyra", zh: "Veyra 助手",
};

export const veyraCopy = {
  title: VEYRA_NAV_LABEL,
  lead: {
    tr: "Veyra, tüm projeler ve yöneticiler için salt okunur yönetici jetonuyla çalışır. Anahtar girmeden açmak için aşağıdaki düğmeyi kullanın.",
    en: "Veyra runs with a read-only admin token across all projects. Use the button below to open it without handling any key.",
    de: "Veyra läuft mit einem schreibgeschützten Admin-Token für alle Projekte. Öffnen Sie es mit der Schaltfläche, ohne einen Schlüssel zu verwenden.",
    fr: "Veyra fonctionne avec un jeton administrateur en lecture seule pour tous les projets. Ouvrez-le avec le bouton ci-dessous, sans manipuler de clé.",
    zh: "Veyra 使用只读的管理员令牌访问所有项目。使用下方按钮即可打开，无需处理任何密钥。",
  },
  open: { tr: "Veyra'yı aç (yönetici)", en: "Open Veyra (admin)", de: "Veyra öffnen (Admin)", fr: "Ouvrir Veyra (admin)", zh: "打开 Veyra（管理员）" },
  opening: { tr: "Açılıyor…", en: "Opening…", de: "Wird geöffnet…", fr: "Ouverture…", zh: "正在打开…" },
  note: {
    tr: "Veyra salt okunurdur; açık yönetici kilidiyle doğrudan bu sayfada açılır ve her açılış kayda geçer.",
    en: "Veyra is read-only; it opens right here with the admin lock open, and every opening is audit-logged.",
    de: "Veyra ist schreibgeschützt; bei geöffneter Admin-Sperre öffnet es direkt hier, jede Öffnung wird protokolliert.",
    fr: "Veyra est en lecture seule ; il s'ouvre ici même avec le verrou admin ouvert, chaque ouverture est journalisée.",
    zh: "Veyra 为只读；管理员锁打开时直接在此页打开，每次打开都会写入审计日志。",
  },
  newTab: { tr: "Yeni sekmede aç", en: "Open in new tab", de: "In neuem Tab öffnen", fr: "Ouvrir dans un nouvel onglet", zh: "在新标签页打开" },
  reload: { tr: "Yeniden bağlan", en: "Reconnect", de: "Neu verbinden", fr: "Reconnecter", zh: "重新连接" },
  frameTitle: { tr: "Veyra asistanı", en: "Veyra assistant", de: "Veyra-Assistent", fr: "Assistant Veyra", zh: "Veyra 助手" },
  disabled: {
    tr: "Veyra bu ortamda kapalı (VEYRA_ENABLED).", en: "Veyra is disabled in this environment (VEYRA_ENABLED).",
    de: "Veyra ist in dieser Umgebung deaktiviert (VEYRA_ENABLED).", fr: "Veyra est désactivé dans cet environnement (VEYRA_ENABLED).",
    zh: "此环境未启用 Veyra（VEYRA_ENABLED）。",
  },
  tokens: { tr: "Platform jetonları", en: "Platform tokens", de: "Plattform-Token", fr: "Jetons de plateforme", zh: "平台令牌" },
  noTokens: {
    tr: "Etkin platform jetonu yok.", en: "No active platform token.", de: "Kein aktiver Plattform-Token.",
    fr: "Aucun jeton de plateforme actif.", zh: "没有有效的平台令牌。",
  },
  expires: { tr: "Bitiş", en: "Expires", de: "Läuft ab", fr: "Expire", zh: "到期" },
  lastUsed: { tr: "Son kullanım", en: "Last used", de: "Zuletzt verwendet", fr: "Dernière utilisation", zh: "最近使用" },
  never: { tr: "hiç", en: "never", de: "nie", fr: "jamais", zh: "从未" },
  revoked: { tr: "iptal", en: "revoked", de: "widerrufen", fr: "révoqué", zh: "已撤销" },
  failed: {
    tr: "Veyra açılamadı. Kilidin açık olduğundan emin olup yeniden deneyin.", en: "Could not open Veyra. Make sure the admin lock is open and try again.",
    de: "Veyra konnte nicht geöffnet werden. Prüfen Sie, ob die Admin-Sperre offen ist, und versuchen Sie es erneut.",
    fr: "Impossible d'ouvrir Veyra. Vérifiez que le verrou admin est ouvert puis réessayez.", zh: "无法打开 Veyra。请确认管理员锁已解锁后重试。",
  },
  popup: {
    tr: "Tarayıcı yeni sekmeyi engelledi; açılır pencerelere izin verip yeniden deneyin.", en: "The browser blocked the new tab; allow pop-ups and try again.",
    de: "Der Browser hat den neuen Tab blockiert; erlauben Sie Pop-ups und versuchen Sie es erneut.",
    fr: "Le navigateur a bloqué le nouvel onglet ; autorisez les fenêtres pop-up puis réessayez.", zh: "浏览器拦截了新标签页；请允许弹出窗口后重试。",
  },
} as const satisfies Record<string, Localized>;
