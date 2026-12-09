import { expect, test, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { qaSupabase, uniqueName } from "./helpers/supabase";
import {
  accountBalance,
  accountIdByName,
  addDays,
  addMonths,
  createBankAccount,
  createCdaViaUi,
  createFundViaUi,
  deleteAccountsLike,
  displayDate,
  fillCdaForm,
  formatGs,
  fundOperation,
  investmentReturnTypeId,
  investmentRow,
  pickDate,
  selectAccount,
  todayInAsuncion,
} from "./helpers/investments";

const PREFIX = "e2e-investments-";

// Cada test arma datos por UI contra Supabase remoto: el timeout por defecto queda corto.
test.setTimeout(120_000);

test.describe("inversiones", () => {
  let supabase: SupabaseClient;

  test.beforeAll(async () => {
    supabase = await qaSupabase();
  });

  test.afterEach(async () => {
    await deleteAccountsLike(supabase, PREFIX);
  });

  // Banco + CDA creado por la UI. `startOffsetMonths` desplaza el inicio respecto de hoy.
  async function setupCda(
    page: Page,
    options: { start: string; maturity: string; principal?: number; frequency?: string }
  ) {
    const bank = uniqueName("investments", "banco");
    const cda = uniqueName("investments", "cda");

    await createBankAccount(supabase, bank, 20_000_000);
    await createCdaViaUi(page, {
      name: cda,
      principal: options.principal ?? 12_000_000,
      rate: 10,
      frequency: options.frequency ?? "Mensual",
      start: options.start,
      maturity: options.maturity,
      payoutName: bank,
      fundingName: bank,
    });

    return { bank, cda };
  }

  async function accountsRow(page: Page, name: string) {
    await page.goto("/protected/accounts");

    return page.getByRole("row").filter({ hasText: name });
  }

  test("P.1 — crear un CDA lo muestra en inversiones y descuenta la cuenta de origen", async ({
    page,
  }) => {
    const bank = uniqueName("investments", "banco");
    const cda = uniqueName("investments", "cda");
    const today = todayInAsuncion();

    await createBankAccount(supabase, bank, 20_000_000);
    await createCdaViaUi(page, {
      name: cda,
      principal: 12_000_000,
      rate: 10,
      frequency: "Mensual",
      start: today,
      maturity: addMonths(today, 12),
      payoutName: bank,
      fundingName: bank,
    });

    const row = investmentRow(page, cda);

    await expect(row).toContainText(formatGs(12_000_000));
    await expect(row).toContainText("CDA");

    await page.goto("/protected/accounts");
    await expect(page.getByText(cda)).toHaveCount(0);
    await expect(page.getByRole("row").filter({ hasText: bank })).toContainText(
      formatGs(8_000_000)
    );
  });

  test("P.2 — convertir una cuenta en fondo mutuo la mueve a inversiones sin perder el historial", async ({
    page,
  }) => {
    const account = uniqueName("investments", "convertir");

    const id = await createBankAccount(supabase, account, 5_000_000);

    const row = await accountsRow(page, account);
    await row.getByRole("link", { name: "Convertir en inversión" }).click();
    await expect(page).toHaveURL(new RegExp(`fromAccountId=${id}`));

    // Al convertir una cuenta existente no se pide la cuenta de origen.
    await expect(page.getByLabel("Cuenta de origen del capital")).toHaveCount(0);

    await page.locator("#kind").click();
    await page.getByRole("option", { name: "Fondo mutuo", exact: true }).click();
    await page.getByRole("button", { name: "Convertir" }).click();
    await expect(page).toHaveURL(/\/protected\/investments$/, { timeout: 20_000 });

    const fundRow = investmentRow(page, account);
    await expect(fundRow).toContainText(formatGs(5_000_000));
    await expect(fundRow).toContainText("Falta valor cuota");

    await page.goto("/protected/accounts");
    await expect(page.getByText(account)).toHaveCount(0);

    await page.goto(`/protected/movements?accountId=${id}`);
    await expect(page.getByText(`${account} saldo inicial`).first()).toBeVisible();
  });

  test("P.3 — validación del alta de CDA", async ({ page }) => {
    const bank = uniqueName("investments", "banco");
    const name = uniqueName("investments", "invalido");
    const today = todayInAsuncion();
    const valid = {
      name,
      principal: 1_000_000,
      rate: 10,
      frequency: "Mensual",
      start: today,
      maturity: addMonths(today, 12),
      payoutName: bank,
      fundingName: bank,
    };

    await createBankAccount(supabase, bank, 2_000_000);

    const submit = () => page.getByRole("button", { name: "Crear" }).click();

    // Vencimiento igual al inicio.
    await page.goto("/protected/investments/create");
    await fillCdaForm(page, { ...valid, maturity: today });
    await submit();
    await expect(page.getByText("El vencimiento debe ser posterior al inicio")).toBeVisible();

    // Vencimiento anterior al inicio.
    await page.goto("/protected/investments/create");
    await fillCdaForm(page, { ...valid, maturity: addMonths(today, -1) });
    await submit();
    await expect(page.getByText("El vencimiento debe ser posterior al inicio")).toBeVisible();

    // Tasa 0 y tasa 150.
    for (const rate of [0, 150]) {
      await page.goto("/protected/investments/create");
      await fillCdaForm(page, { ...valid, rate });
      await submit();
      await expect(page.getByText("La tasa debe estar entre 0 y 100")).toBeVisible();
    }

    // Sin cuenta de cobro.
    await page.goto("/protected/investments/create");
    await fillCdaForm(page, { ...valid, payoutName: undefined });
    await submit();
    await expect(page.getByText("Elegí la cuenta de cobro")).toBeVisible();

    // Sin cuenta de origen del capital.
    await page.goto("/protected/investments/create");
    await fillCdaForm(page, { ...valid, fundingName: undefined });
    await submit();
    await expect(page.getByText("Elegí de qué cuenta sale el capital")).toBeVisible();

    // No se creó nada.
    const { data } = await supabase.from("accounts").select("id").eq("name", name);
    expect(data).toHaveLength(0);
  });

  test("P.4 — registrar el cobro de intereses de un CDA", async ({ page }) => {
    const today = todayInAsuncion();
    const start = addMonths(today, -1);
    const { bank, cda } = await setupCda(page, { start, maturity: addMonths(start, 12) });

    const row = investmentRow(page, cda);
    await expect(row).toContainText("Cobro pendiente");
    await expect(row).toContainText(displayDate(addMonths(start, 1)));

    await row.getByRole("link", { name: "Registrar cobro" }).click();
    await expect(page.getByLabel("Monto", { exact: true })).toHaveValue(
      (100_000).toLocaleString("es-PY")
    );
    await expect(page.locator("#account_id")).toContainText(bank);
    await page.getByRole("button", { name: "Registrar cobro" }).click();
    await expect(page).toHaveURL(/\/protected\/investments$/, { timeout: 20_000 });

    expect(await accountBalance(supabase, bank)).toBe(8_000_000 + 100_000);
    expect(await accountBalance(supabase, cda)).toBe(12_000_000);

    const updated = investmentRow(page, cda);
    await expect(updated).toContainText(formatGs(12_000_000));
    await expect(updated).toContainText(`+${formatGs(100_000)}`);
    await expect(updated).toContainText(displayDate(addMonths(start, 2)));

    // El movimiento aparece con el tipo fijo.
    const { data } = await supabase
      .from("movements")
      .select("movement_type_id, amount, type")
      .eq("investment_account_id", await accountIdByName(supabase, cda));
    expect(data).toEqual([
      { movement_type_id: investmentReturnTypeId, amount: 100_000, type: "credit" },
    ]);

    await page.goto(
      `/protected/movements?accountId=${await accountIdByName(supabase, bank)}`
    );
    await expect(
      page.getByRole("row").filter({ hasText: `Intereses CDA ${cda}` }).first()
    ).toContainText("Rendimientos de inversiones");
  });

  test("P.5 — aportar a un fondo muestra la compra de cuotapartes y actualiza saldos", async ({
    page,
  }) => {
    const bank = uniqueName("investments", "banco");
    const fund = uniqueName("investments", "fondo");

    await createBankAccount(supabase, bank, 20_000_000);
    await createFundViaUi(page, fund);

    await investmentRow(page, fund).getByRole("link", { name: "Aportar" }).click();
    await selectAccount(page, "bank_account_id", bank);
    await page.getByLabel("Monto", { exact: true }).fill("10000000");
    await page.getByLabel("Valor cuota", { exact: true }).fill("1250");
    await expect(page.getByTestId("operation-preview")).toHaveText("Compra 8.000,0000 cuotapartes");
    await page.getByRole("button", { name: "Aportar", exact: true }).click();
    await expect(page).toHaveURL(/\/protected\/investments$/, { timeout: 20_000 });

    expect(await accountBalance(supabase, bank)).toBe(10_000_000);
    expect(await accountBalance(supabase, fund)).toBe(10_000_000);

    const row = investmentRow(page, fund);
    await expect(row).toContainText(formatGs(10_000_000));
    await expect(row).toContainText("Cuotapartes: 8.000,0000");
    await expect(row).toContainText("Último valor cuota: 1.250");
  });

  test("P.6 y P.7 — actualizar el valor cuota registra la ganancia o pérdida", async ({ page }) => {
    const bank = uniqueName("investments", "banco");
    const fund = uniqueName("investments", "fondo");

    await createBankAccount(supabase, bank, 20_000_000);
    await createFundViaUi(page, fund);
    await fundOperation(page, fund, "in", bank, 10_000_000, 1250);
    await expect(page).toHaveURL(/\/protected\/investments$/, { timeout: 20_000 });

    const update = async (unitValue: number) => {
      await page.goto("/protected/investments");
      await investmentRow(page, fund).getByRole("link", { name: "Actualizar valor" }).click();
      await page.getByLabel("Valor cuota", { exact: true }).fill(String(unitValue));
    };

    // P.6 — sube a 1300.
    await update(1300);
    await expect(page.getByTestId("valuation-preview")).toHaveText(
      "8.000,0000 cuotapartes × 1.300 = Gs. 10.400.000 (+Gs. 400.000)"
    );
    await page.getByRole("button", { name: "Actualizar valor" }).click();
    await expect(page).toHaveURL(/\/protected\/investments$/, { timeout: 20_000 });
    expect(await accountBalance(supabase, fund)).toBe(10_400_000);
    await expect(investmentRow(page, fund)).toContainText(formatGs(10_400_000));
    await expect(investmentRow(page, fund)).toContainText(`+${formatGs(400_000)}`);

    // P.6 — baja a 1200.
    await update(1200);
    await page.getByRole("button", { name: "Actualizar valor" }).click();
    await expect(page).toHaveURL(/\/protected\/investments$/, { timeout: 20_000 });
    expect(await accountBalance(supabase, fund)).toBe(9_600_000);
    await expect(investmentRow(page, fund)).toContainText(formatGs(9_600_000));
    await expect(investmentRow(page, fund)).toContainText(`-${formatGs(400_000)}`);

    // P.7 — el mismo valor otra vez: no cambia nada.
    await update(1200);
    await page.getByRole("button", { name: "Actualizar valor" }).click();
    await expect(page.getByText("El valor del fondo no cambió")).toBeVisible();
    expect(await accountBalance(supabase, fund)).toBe(9_600_000);
  });

  test("P.8 — completar el valor cuota de un fondo convertido y valorizarlo", async ({ page }) => {
    const fund = uniqueName("investments", "convertido");

    const id = await createBankAccount(supabase, fund, 5_000_000);

    const row = await accountsRow(page, fund);
    await row.getByRole("link", { name: "Convertir en inversión" }).click();
    await page.locator("#kind").click();
    await page.getByRole("option", { name: "Fondo mutuo", exact: true }).click();
    await page.getByRole("button", { name: "Convertir" }).click();
    await expect(page).toHaveURL(/\/protected\/investments$/, { timeout: 20_000 });

    await page.goto(`/protected/investments/${id}/valuation`);
    await expect(page.getByText("Hay aportes o retiros sin valor cuota.")).toBeVisible();
    await expect(page.getByLabel("Valor cuota", { exact: true })).toHaveCount(0);

    await page.goto(`/protected/investments/${id}`);
    await page.getByLabel(/^Valor cuota de /).fill("1000");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("Valor cuota guardado")).toBeVisible();
    await expect(page.locator("dl").getByText("Cuotapartes", { exact: true }).locator("xpath=..")).toContainText("5.000,0000");

    await page.goto(`/protected/investments/${id}/valuation`);
    await page.getByLabel("Valor cuota", { exact: true }).fill("1100");
    await page.getByRole("button", { name: "Actualizar valor" }).click();
    await expect(page).toHaveURL(new RegExp(`/protected/investments/${id}$`));
    expect(await accountBalance(supabase, fund)).toBe(5_500_000);
  });

  test("P.9 — retirar de un fondo valida las cuotapartes disponibles", async ({ page }) => {
    const bank = uniqueName("investments", "banco");
    const fund = uniqueName("investments", "fondo");

    await createBankAccount(supabase, bank, 20_000_000);
    await createFundViaUi(page, fund);
    await fundOperation(page, fund, "in", bank, 10_000_000, 1250);
    await expect(page).toHaveURL(/\/protected\/investments$/, { timeout: 20_000 });

    await fundOperation(page, fund, "out", bank, 20_000_000, 1250);
    await expect(page.getByText("El retiro supera las cuotapartes del fondo")).toBeVisible();
    expect(await accountBalance(supabase, fund)).toBe(10_000_000);
    expect(await accountBalance(supabase, bank)).toBe(10_000_000);

    await fundOperation(page, fund, "out", bank, 1_250_000, 1250);
    await expect(page).toHaveURL(/\/protected\/investments$/, { timeout: 20_000 });
    expect(await accountBalance(supabase, bank)).toBe(11_250_000);
    await expect(investmentRow(page, fund)).toContainText("Cuotapartes: 7.000,0000");
  });

  test("P.10 — actualizar el valor con fecha anterior al último aporte falla", async ({ page }) => {
    const bank = uniqueName("investments", "banco");
    const fund = uniqueName("investments", "fondo");

    await createBankAccount(supabase, bank, 20_000_000);
    await createFundViaUi(page, fund);
    await fundOperation(page, fund, "in", bank, 10_000_000, 1250);
    await expect(page).toHaveURL(/\/protected\/investments$/, { timeout: 20_000 });

    await page.goto("/protected/investments");
    await investmentRow(page, fund).getByRole("link", { name: "Actualizar valor" }).click();
    await page.getByLabel("Valor cuota", { exact: true }).fill("1300");
    await pickDate(page, "date", addDays(todayInAsuncion(), -1));
    await page.getByRole("button", { name: "Actualizar valor" }).click();
    await expect(
      page.getByText("La fecha no puede ser anterior al último aporte o retiro")
    ).toBeVisible();
    expect(await accountBalance(supabase, fund)).toBe(10_000_000);
  });

  test("P.11 — el dashboard avisa los cobros de intereses próximos", async ({ page }) => {
    const start = addMonths(addDays(todayInAsuncion(), 3), -1);
    const { cda } = await setupCda(page, { start, maturity: addMonths(start, 12) });
    const id = await accountIdByName(supabase, cda);

    await page.goto("/protected");

    const card = page.getByText("Próximos cobros de intereses").locator("xpath=../..");
    await expect(card).toContainText(cda);

    const link = card.getByRole("link", { name: "Registrar cobro" });
    await expect(link).toHaveAttribute(
      "href",
      `/protected/investments/${id}/interest?returnTo=%2Fprotected`
    );
    await link.click();
    await expect(page).toHaveURL(`/protected/investments/${id}/interest?returnTo=%2Fprotected`);
  });

  test("P.12 — el card de patrimonio separa lo invertido", async ({ page }) => {
    const bank = uniqueName("investments", "banco");
    const fund = uniqueName("investments", "fondo");

    await createBankAccount(supabase, bank, 3_000_000);
    await createFundViaUi(page, fund);

    const read = async () => {
      await page.goto("/protected");

      const card = page.getByText("Patrimonio total", { exact: true }).locator("xpath=../..");
      const text = (await card.innerText()).replace(/\s+/g, " ");
      const number = (match: RegExpMatchArray | null) =>
        Number((match?.[1] ?? "0").replace(/\./g, ""));

      return {
        total: number(text.match(/Gs\. (-?[\d.]+)/)),
        invested: number(text.match(/Invertido Gs\. (-?[\d.]+)/)),
      };
    };

    const before = await read();

    await fundOperation(page, fund, "in", bank, 1_000_000, 1000);
    await expect(page).toHaveURL(/\/protected\/investments$/, { timeout: 20_000 });

    const after = await read();

    expect(after.invested).toBe(before.invested + 1_000_000);
    expect(after.total).toBe(before.total);
  });

  test("P.13 — editar una inversión desde cuentas redirige a inversiones", async ({ page }) => {
    const today = todayInAsuncion();
    const { cda } = await setupCda(page, { start: today, maturity: addMonths(today, 12) });
    const id = await accountIdByName(supabase, cda);

    await page.goto(`/protected/accounts/edit/${id}`);
    await expect(page).toHaveURL(`/protected/investments/edit/${id}`);
  });

  test("P.14 — registrar el vencimiento de un CDA devuelve el capital", async ({ page }) => {
    const today = todayInAsuncion();
    const maturity = addMonths(today, -1);
    const { bank, cda } = await setupCda(page, {
      start: addMonths(today, -13),
      maturity,
    });

    const row = investmentRow(page, cda);
    await expect(row).toContainText("Vencido");

    await row.getByRole("link", { name: "Registrar vencimiento" }).click();
    await expect(page).toHaveURL(/\/protected\/transfers\/create/);
    await expect(page.locator("#from_account_id")).toContainText(cda);
    await expect(page.locator("#to_account_id")).toContainText(bank);
    await expect(page.getByLabel("Monto", { exact: true })).toHaveValue(
      (12_000_000).toLocaleString("es-PY")
    );

    // La descripción llega precargada ("Vencimiento <CDA>") y se crea sin escribirla.
    await expect(page.getByLabel("Descripción")).toHaveValue(`Vencimiento ${cda}`);
    await page.getByRole("button", { name: "Crear", exact: true }).click();
    await expect(page).toHaveURL(/\/protected\/investments$/, { timeout: 20_000 });

    const updated = investmentRow(page, cda);
    await expect(updated).toContainText("Finalizado");
    await expect(updated).toContainText(formatGs(0));
    expect(await accountBalance(supabase, cda)).toBe(0);
    expect(await accountBalance(supabase, bank)).toBe(20_000_000);
  });

  test("P.15 — el select de cuenta agrupa cuentas e inversiones", async ({ page }) => {
    const bank = uniqueName("investments", "banco");
    const fund = uniqueName("investments", "fondo");

    await createBankAccount(supabase, bank, 0);
    await createFundViaUi(page, fund);

    await page.goto("/protected/movements/create");
    await page.locator("#account_id").click();

    const listbox = page.getByRole("listbox");
    await expect(listbox.getByText("Cuentas", { exact: true })).toBeVisible();
    await expect(listbox.getByText("Inversiones", { exact: true })).toBeVisible();

    // El fondo está en el grupo "Inversiones" y la cuenta bancaria en "Cuentas".
    const investmentsGroup = listbox
      .getByRole("group")
      .filter({ has: page.getByText("Inversiones", { exact: true }) });
    await expect(investmentsGroup.getByRole("option", { name: fund })).toBeVisible();
    await expect(investmentsGroup.getByRole("option", { name: bank })).toHaveCount(0);
  });

  test("P.17 — el tipo 'Rendimientos de inversiones' está protegido", async ({ page }) => {
    await page.goto("/protected/movement-types");

    const row = page.getByRole("row").filter({ hasText: "Rendimientos de inversiones" });
    await expect(row).toBeVisible();
    await expect(row.getByRole("link")).toHaveCount(0);

    const response = await page.goto(
      `/protected/movement-types/edit/${investmentReturnTypeId}`
    );
    expect(response?.status()).toBe(404);
  });

  test("P.18 — eliminar un fondo vuelve a inversiones", async ({ page }) => {
    const fund = uniqueName("investments", "fondo");

    await createFundViaUi(page, fund);
    await investmentRow(page, fund).getByRole("link", { name: "Eliminar inversión" }).click();
    await expect(page).toHaveURL(/\/protected\/accounts\/delete\//);
    await page.getByRole("button", { name: "Eliminar", exact: true }).click();
    await expect(page).toHaveURL(/\/protected\/investments$/, { timeout: 20_000 });
    await expect(page.getByText(fund)).toHaveCount(0);
  });

  test.describe("mobile", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("P.16 — el menú móvil tiene Inversiones y la lista son tarjetas sin desborde", async ({
      page,
    }) => {
      const fund = uniqueName("investments", "fondo");

      await createFundViaUi(page, fund);

      await page.getByRole("button", { name: "Abrir menú" }).click();
      await expect(page.getByRole("menuitem", { name: /Inversiones/ })).toBeVisible();
      await page.keyboard.press("Escape");

      await expect(page.getByRole("listitem").filter({ hasText: fund })).toBeVisible();
      await expect(page.getByRole("table")).toBeHidden();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
});
