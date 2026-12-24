import { expect, test } from "@playwright/test";
import { nextTotp, totp } from "./totp";

const email = process.env.E2E_ADMIN_EMAIL;
const password = process.env.E2E_ADMIN_PASSWORD;
const secret = process.env.E2E_ADMIN_TOTP_SECRET;

test.describe("gerçek yönetici MFA ve kilit oturumu", () => {
  test.skip(
    !email || !password || !secret,
    "E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD ve E2E_ADMIN_TOTP_SECRET gerekli",
  );

  test("MFA girişi ve 30 dakikalık kilit yenilemede korunur", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("E-posta adresi").fill(email!);
    await page.getByLabel("Şifre", { exact: true }).fill(password!);
    await page.getByRole("button", { name: "Giriş yap" }).click();

    await expect(page.getByText("İki adımlı doğrulama", { exact: true })).toBeVisible();
    const loginCode = totp(secret!);
    await page.getByLabel("Doğrulama kodu 1", { exact: true }).focus();
    await page.keyboard.type(loginCode);
    await expect(page).toHaveURL(/\/clientarea(?:\/)?$/, { timeout: 15_000 });

    await page.goto("/tiramisu");
    await expect(page.getByRole("heading", { name: "Yönetim alanı kilidi" })).toBeVisible();

    const unlockCode = await nextTotp(secret!, loginCode);
    await page.getByLabel("Doğrulama kodu 1", { exact: true }).focus();
    await page.keyboard.type(unlockCode);
    await expect(page.getByRole("heading", { name: "Genel bakış" })).toBeVisible({
      timeout: 15_000,
    });
    // Satış analitiği ana sayfada değil, Gelişmiş > Ayrıntılı istatistikler sayfasında.
    await page.goto("/tiramisu/stats");
    await expect(page.getByRole("heading", { name: "Satış performansı" })).toBeVisible();
    await expect(page.getByText(/^st\./)).toHaveCount(0);

    await page.goto("/tiramisu");
    await page.reload();
    await expect(page.getByRole("heading", { name: "Genel bakış" })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole("heading", { name: "Yönetim alanı kilidi" })).toHaveCount(0);

    const failedDeployments = page.locator('a[href="/tiramisu/deployments?status=failed"]').first();
    await expect(failedDeployments).toBeVisible();
    await failedDeployments.click();
    await expect(page).toHaveURL(/\/tiramisu\/deployments\?status=failed$/);
    await expect(page.getByRole("button", { name: "Başarısız" })).toHaveAttribute("aria-pressed", "true");

    await page.goto("/tiramisu");
    await expect(page.getByRole("heading", { name: "Genel bakış" })).toBeVisible();

    await page.getByRole("button", { name: "Kilitle" }).click();
    await expect(page.getByRole("heading", { name: "Yönetim alanı kilidi" })).toBeVisible();
  });
});
