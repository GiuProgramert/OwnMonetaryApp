import { expect, test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  addDays,
  addMonths,
  displayDate,
  selectAccount,
  todayInAsuncion,
  transferTypeId,
  investmentReturnTypeId,
} from "./helpers/investments";
import { qaSupabase, uniqueName } from "./helpers/supabase";

const gs = (n: number) => n.toLocaleString("es-PY");

const today = todayInAsuncion();
const monthStart = `${today.slice(0, 8)}01`;
const monthEnd = addDays(addMonths(monthStart, 1), -1);
const prevMonthStart = addMonths(monthStart, -1);
const prevMonthEnd = addDays(monthStart, -1);

// Lunes de la semana de `date` (YYYY-MM-DD).
function mondayOf(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();

  return addDays(date, -((dow + 6) % 7));
}

const description = (page: Page) => page.getByRole("dialog");
const promptBox = (page: Page) => page.getByLabel("Prompt", { exact: true });

async function openDialog(page: Page) {
  await page.getByRole("button", { name: "Analizar con IA" }).click();
}

test.describe("prompt de IA de movimientos", () => {
  let supabase: SupabaseClient;
  let typeA = { id: "", name: "" };
  let typeB = { id: "", name: "" };
  let accountId = "";
  let accountName = "";
  const createdAccounts: string[] = [];
  const createdDebts: string[] = [];

  async function newAccount(suffix: string) {
    const name = uniqueName("ai-prompt", suffix);
    const { data, error } = await supabase.from("accounts").insert({ name }).select("id").single();

    if (error) {
      throw new Error(error.message);
    }

    createdAccounts.push(data.id);

    return { id: data.id as string, name };
  }

  async function insertMovement(
    desc: string,
    date: string,
    options: { account?: string; type?: "debit" | "credit"; typeId?: string; amount?: number } = {}
  ) {
    const { error } = await supabase.from("movements").insert({
      account_id: options.account ?? accountId,
      movement_type_id: options.typeId ?? typeB.id,
      description: desc,
      amount: options.amount ?? 50000,
      type: options.type ?? "debit",
      date: `${date}T10:00:00`,
    });

    if (error) {
      throw new Error(error.message);
    }
  }

  // Datos de P.1: crédito de hoy (A), débito de hoy (B) y débito del mes anterior (B).
  async function seedBase() {
    await insertMovement("Sueldo P1", today, { type: "credit", typeId: typeA.id, amount: 3000000 });
    await insertMovement("Super P1", today, { typeId: typeB.id, amount: 120000 });
    await insertMovement("Viejo P1", prevMonthStart, { typeId: typeB.id, amount: 40000 });
  }

  test.beforeAll(async () => {
    supabase = await qaSupabase();

    const { data, error } = await supabase
      .from("movement_types")
      .select("id,name")
      .not("id", "in", `(${transferTypeId},${investmentReturnTypeId})`)
      .order("name")
      .limit(2);

    if (error || !data || data.length < 2) {
      throw new Error("Hacen falta dos tipos de movimiento no protegidos");
    }

    typeA = data[0];
    typeB = data[1];
  });

  test.beforeEach(async () => {
    const account = await newAccount("main");

    accountId = account.id;
    accountName = account.name;
  });

  test.afterEach(async () => {
    for (const id of createdDebts.splice(0)) {
      await supabase.from("debts").delete().eq("id", id);
    }

    for (const id of createdAccounts.splice(0)) {
      await supabase.from("accounts").delete().eq("id", id);
    }
  });

  test("P.1 — sin período usa el mes actual y excluye lo anterior", async ({ page }) => {
    await seedBase();
    await page.goto(`/protected/movements?accountId=${accountId}`);
    await openDialog(page);

    await expect(description(page)).toContainText(
      `Período: ${displayDate(monthStart)} al ${displayDate(monthEnd)}`
    );

    const box = promptBox(page);

    await expect(box).toBeVisible();

    const text = await box.inputValue();
    const rowA = text.split("\n").find((l) => l.includes("Sueldo P1")) ?? "";
    const rowB = text.split("\n").find((l) => l.includes("Super P1")) ?? "";

    expect(rowA).toContain("Crédito");
    expect(rowA).toContain(typeA.name);
    expect(rowB).toContain("Débito");
    expect(rowB).toContain(typeB.name);
    expect(text).toContain("Movimientos incluidos: 2");
    expect(text).toContain(`Cuenta: ${accountName}`);
    expect(text).not.toContain("Viejo P1");
    expect(text).not.toContain("## Deudas involucradas");
    expect(text).toContain(`Ingresos: Gs. ${gs(3000000)}`);
  });

  test("P.2 — período del mes anterior en la URL", async ({ page }) => {
    await seedBase();
    await page.goto(
      `/protected/movements?accountId=${accountId}&startDate=${prevMonthStart}&endDate=${prevMonthEnd}`
    );
    await openDialog(page);

    await expect(description(page)).toContainText(
      `Período: ${displayDate(prevMonthStart)} al ${displayDate(prevMonthEnd)}`
    );
    await expect(promptBox(page)).toBeVisible();

    const text = await promptBox(page).inputValue();

    expect(text).toContain("Viejo P1");
    expect(text).not.toContain("Sueldo P1");
    expect(text).not.toContain("Super P1");
  });

  test("P.3 — solo startDate termina hoy", async ({ page }) => {
    await seedBase();
    await page.goto(`/protected/movements?accountId=${accountId}&startDate=${prevMonthStart}`);
    await openDialog(page);

    await expect(description(page)).toContainText(
      `Período: ${displayDate(prevMonthStart)} al ${displayDate(today)}`
    );
    await expect(promptBox(page)).toBeVisible();

    const text = await promptBox(page).inputValue();

    expect(text).toContain("Sueldo P1");
    expect(text).toContain("Super P1");
    expect(text).toContain("Viejo P1");
  });

  test("P.4 — filtro por tipo de movimiento", async ({ page }) => {
    await seedBase();
    await page.goto(`/protected/movements?accountId=${accountId}&movementTypeId=${typeB.id}`);
    await openDialog(page);
    await expect(promptBox(page)).toBeVisible();

    const text = await promptBox(page).inputValue();

    expect(text).toContain("Super P1");
    expect(text).not.toContain("Sueldo P1");
    expect(text).toContain(`Tipo de movimiento: ${typeB.name}`);
  });

  test("P.5 — pago de deuda en cuotas aparece con su deuda", async ({ page }) => {
    const debtName = uniqueName("ai-prompt", "deuda");

    await seedBase();

    await page.goto("/protected/debts/create");
    await page.getByLabel("Nombre").fill(debtName);
    await page.locator("#kind").click();
    await page.getByRole("option", { name: "En cuotas", exact: true }).click();
    await page.locator("#amount").fill("100000");
    await page.locator("#movement_type_id").click();
    await page.getByRole("option", { name: typeB.name, exact: true }).click();

    // Vencimiento: el día de hoy, elegido en el DatePicker.
    await page.locator("#first_due_date").click();

    const popover = page.locator("[data-slot=popover-content]");

    await popover.locator(`td[data-day="${today}"]:not([data-outside="true"]) button`).click();
    await page.keyboard.press("Escape");
    await expect(popover).toBeHidden();

    await page.locator("#total_installments").fill("12");
    await page.locator("#pending_installments").fill("12");
    await page.getByRole("button", { name: "Crear" }).click();
    await expect(page).toHaveURL(/\/protected\/debts$/);

    const { data: debt } = await supabase.from("debts").select("id").eq("name", debtName).single();

    expect(debt).not.toBeNull();
    createdDebts.push(debt!.id);

    await page.goto(`/protected/debts/${debt!.id}/pay`);
    await selectAccount(page, "account_id", accountName);
    await page.getByRole("button", { name: "Registrar pago" }).click();
    await expect(page).not.toHaveURL(/\/pay/);

    await page.goto(`/protected/movements?accountId=${accountId}`);
    await openDialog(page);
    await expect(promptBox(page)).toBeVisible();

    const text = await promptBox(page).inputValue();
    const paymentRow = text.split("\n").find((l) => l.startsWith("|") && l.includes("Cuota 1/12")) ?? "";

    expect(paymentRow).toContain(debtName);
    expect(paymentRow.trim().endsWith(`| ${debtName} |`)).toBe(true);
    expect(text).toContain("## Deudas involucradas");
    expect(text).toContain(`${debtName} (En cuotas)`);
    expect(text).toContain("1/12 cuotas pagadas");
    expect(text).toContain(`faltan Gs. ${gs(1100000)}`);
  });

  test("P.6 — transferencias entre cuentas propias marcadas solo por transfer_id", async ({
    page,
  }) => {
    const dest = await newAccount("dest");

    await insertMovement("Transferencia a un amigo P6", today, { amount: 30000 });

    const { error } = await supabase.rpc("create_transfer", {
      p_from_account_id: accountId,
      p_to_account_id: dest.id,
      p_amount: 50000,
      p_date: `${today}T11:00`,
      p_description: "Traspaso P6",
    });

    expect(error).toBeNull();

    await page.goto(`/protected/movements?accountId=${accountId}`);
    await openDialog(page);
    await expect(promptBox(page)).toBeVisible();

    let text = await promptBox(page).inputValue();
    let rows = text.split("\n");
    const transferRow = rows.find((l) => l.startsWith("|") && l.includes("Traspaso P6")) ?? "";
    const friendRow = rows.find((l) => l.includes("Transferencia a un amigo P6")) ?? "";

    expect(transferRow).toContain("Débito (transferencia entre cuentas propias)");
    expect(friendRow).toContain("Débito");
    expect(friendRow).not.toContain("transferencia entre cuentas propias");
    expect(text).toContain("incluyen las transferencias entre cuentas propias");
    expect(text).not.toContain("no incluyen las transferencias");

    await page.goto(
      `/protected/movements?accountId=all&startDate=${monthStart}&endDate=${monthEnd}`
    );
    await openDialog(page);
    await expect(promptBox(page)).toBeVisible();

    text = await promptBox(page).inputValue();
    rows = text.split("\n").filter((l) => l.startsWith("|") && l.includes("Traspaso P6"));

    expect(rows).toHaveLength(2);
    expect(rows.some((l) => l.includes("Débito (transferencia entre cuentas propias)"))).toBe(true);
    expect(rows.some((l) => l.includes("Crédito (transferencia entre cuentas propias)"))).toBe(true);
    expect(text).toContain("no incluyen las transferencias entre cuentas propias");
  });

  test("P.7 — Copiar copia el texto editado y reabrir lo regenera", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await seedBase();
    await page.goto(`/protected/movements?accountId=${accountId}`);
    await openDialog(page);

    const box = promptBox(page);

    await expect(box).toBeVisible();
    await box.press("Control+End");
    await box.pressSequentially("EDITADO P7");
    await page.getByRole("button", { name: "Copiar" }).click();
    await expect(page.getByRole("button", { name: "¡Copiado!" })).toBeVisible();

    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    const content = await box.inputValue();

    expect(content).toContain("EDITADO P7");
    expect(clipboard).toBe(content);

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await openDialog(page);
    await expect(promptBox(page)).toBeVisible();
    await expect(promptBox(page)).not.toHaveValue(/EDITADO P7/);
  });

  test("P.8 — sin movimientos no hay textarea ni Copiar", async ({ page }) => {
    await page.goto(`/protected/movements?accountId=${accountId}`);
    await openDialog(page);

    await expect(page.getByText("No hay movimientos para analizar con estos filtros.")).toBeVisible();
    await expect(promptBox(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Copiar" })).toHaveCount(0);
  });

  test("P.9 — el pipe de la descripción se escapa", async ({ page }) => {
    await insertMovement("Pago | prueba P9", today);
    await page.goto(`/protected/movements?accountId=${accountId}`);
    await openDialog(page);
    await expect(promptBox(page)).toBeVisible();

    const text = await promptBox(page).inputValue();

    expect(text).toContain("Pago \\| prueba P9");

    const row = text.split("\n").find((l) => l.includes("prueba P9")) ?? "";
    const unescaped = row.replace(/\\\|/g, "");

    // 7 celdas = 8 separadores `|` sin escapar.
    expect(unescaped.split("|").length - 1).toBe(8);
  });

  test("P.10 — vista calendario usa la semana visible", async ({ page }) => {
    const monday = mondayOf(today);
    const lastMonday = addDays(monday, -7);

    await insertMovement("Esta semana P10", today);
    await insertMovement("Semana pasada P10", addDays(today, -7));

    await page.goto(`/protected/movements?view=calendar&accountId=${accountId}`);
    await openDialog(page);
    await expect(description(page)).toContainText(
      `Período: ${displayDate(monday)} al ${displayDate(addDays(monday, 6))}`
    );
    await expect(promptBox(page)).toBeVisible();

    let text = await promptBox(page).inputValue();

    expect(text).toContain("Esta semana P10");
    expect(text).not.toContain("Semana pasada P10");

    await page.goto(
      `/protected/movements?view=calendar&accountId=${accountId}&week=${lastMonday}`
    );
    await openDialog(page);
    await expect(description(page)).toContainText(
      `Período: ${displayDate(lastMonday)} al ${displayDate(addDays(lastMonday, 6))}`
    );
    await expect(promptBox(page)).toBeVisible();

    text = await promptBox(page).inputValue();

    expect(text).toContain("Semana pasada P10");
    expect(text).not.toContain("Esta semana P10");
  });

  test.describe("mobile", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("P.11 — botón visible, diálogo en pantalla y Copiar clickeable", async ({ page }) => {
      await seedBase();
      await page.goto(`/protected/movements?accountId=${accountId}`);

      const trigger = page.getByRole("button", { name: "Analizar con IA" });

      await expect(trigger).toBeVisible();
      await trigger.click();
      await expect(promptBox(page)).toBeVisible();

      // El diálogo abre con zoom-in-95 sobre un transform que lo centra: mientras corre la
      // animación está corrido hacia abajo a la derecha. Se mide ya asentado.
      await page.getByRole("dialog").evaluate((el) =>
        Promise.all(el.getAnimations().map((animation) => animation.finished))
      );

      const dialogBox = await page.getByRole("dialog").boundingBox();

      expect(dialogBox).not.toBeNull();
      expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
      expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(390);
      expect(dialogBox!.y + dialogBox!.height).toBeLessThanOrEqual(844);

      const copy = page.getByRole("button", { name: "Copiar" });

      await expect(copy).toBeVisible();
      await copy.click({ trial: true });
    });
  });

  test("filtros desde la UI no producen «Filtros inválidos»", async ({ page }) => {
    // Recorre ~8 cambios de filtro con ida y vuelta al servidor: no entra en el timeout base.
    test.setTimeout(120_000);
    await seedBase();
    await page.goto("/protected/movements");

    const expectOk = async () => {
      await openDialog(page);
      await expect(
        promptBox(page).or(page.getByText("No hay movimientos para analizar con estos filtros."))
      ).toBeVisible();
      await expect(page.getByText("Filtros inválidos")).toHaveCount(0);
      await expect(page.getByText("No se pudo generar el prompt")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toBeHidden();
    };

    await expectOk();

    // Cuenta.
    await page.getByRole("combobox").nth(0).click();
    await page.getByRole("option", { name: accountName, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`accountId=${accountId}`));
    await expectOk();

    // Tipo de movimiento.
    await page.getByRole("combobox").nth(1).click();
    await page.getByRole("option", { name: typeB.name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`movementTypeId=${typeB.id}`));
    await expectOk();

    // Período: preset y fechas a mano.
    await page.getByRole("button", { name: "Mes anterior" }).click();
    await expect(page).toHaveURL(/startDate=/);
    await expectOk();

    await page.locator("#startDate").fill(monthStart);
    await expect(page).toHaveURL(new RegExp(`startDate=${monthStart}`));
    await expectOk();

    // Volver a «todos».
    await page.getByRole("combobox").nth(1).click();
    await page.getByRole("option", { name: "Todos los tipos", exact: true }).click();
    await expect(page).not.toHaveURL(/movementTypeId/);
    await expectOk();

    await page.getByRole("combobox").nth(0).click();
    await page.getByRole("option", { name: "Todas las cuentas", exact: true }).click();
    await expect(page).toHaveURL(/accountId=all/);
    await expectOk();

    await page.getByRole("button", { name: "Limpiar filtros" }).click();
    await expect(page).not.toHaveURL(/startDate/);
    await expectOk();
  });
});
