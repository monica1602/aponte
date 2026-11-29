import { expect, test } from "@playwright/test";
import { adminLogin, expectFitsMobile, login, MAIN, sql, unique } from "./helpers";

test("minha evolucao: so o proprio mentorado ve, e o admin ve a mesma evolucao", async ({ browser }) => {
  const anon = await (await browser.newContext({ baseURL: MAIN })).newPage();
  await anon.goto("/minha-evolucao");
  await expect(anon).toHaveURL(/\/login/);
  const mentor = await (await browser.newContext({ baseURL: MAIN })).newPage();
  await login(mentor, "carlos@ponte.dev");
  await mentor.goto("/minha-evolucao");
  await expect(mentor).toHaveURL(/\/dashboard$/);
  const [{ id: pedro }] = await sql<{ id: number }>("main", "SELECT id FROM users WHERE email = ?", ["pedro@email.com"]);
  const goal = unique("Meta evolucao");
  await sql("main", "INSERT INTO learning_goals (mentee_id, title) VALUES (?,?)", [pedro, goal]);
  try {
    const page = await (await browser.newContext({ baseURL: MAIN })).newPage();
    await login(page, "pedro@email.com");
    await page.goto("/dashboard");
    await page.getByRole("link", { name: "Ver minha evolucao →" }).click();
    await expect(page).toHaveURL(/\/minha-evolucao$/);
    await expect(page.getByRole("heading", { name: "Minha evolucao" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Numeros da evolucao" }).locator("li")).toHaveCount(7);
    await expect(page.getByRole("img", { name: "Evolucao nos ultimos 12 meses" })).toBeVisible();
    await expect(page.getByText(goal)).toBeVisible();
    await page.getByText("Ver em tabela").click();
    await expect(page.locator("table tbody tr")).toHaveCount(12);
    await expectFitsMobile(page);

    const admin = await (await browser.newContext({ baseURL: MAIN })).newPage();
    await adminLogin(admin);
    await admin.goto(`/admin/usuarios/${pedro}`);
    await expect(admin.getByRole("heading", { name: "Evolucao", exact: true })).toBeVisible();
    await expect(admin.getByRole("region", { name: "Evolucao" }).getByText(goal)).toBeVisible();
    await expectFitsMobile(admin);
  } finally {
    await sql("main", "DELETE FROM learning_goals WHERE title = ?", [goal]);
  }
});
