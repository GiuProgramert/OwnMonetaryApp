import { expect, type Locator, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";

export const investmentReturnTypeId = "b3c1d2e4-5f60-4a71-8b92-c3d4e5f60718";
export const transferTypeId = "e7f1b48a-be01-48a5-9982-5a4d4025493c";

export const formatGs = (amount: number) => `Gs. ${amount.toLocaleString("es-PY")}`;

// `YYYY-MM-DD` de hoy en America/Asuncion.
export function todayInAsuncion() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Asuncion",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

const pad = (value: number) => String(value).padStart(2, "0");

// Suma meses como Postgres: el día se acota al último del mes (31/01 + 1 mes = 28/02).
export function addMonths(date: string, months: number) {
  const [year, month, day] = date.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)
  ).getUTCDate();

  return `${target.getUTCFullYear()}-${pad(target.getUTCMonth() + 1)}-${pad(
    Math.min(day, lastDay)
  )}`;
}

export function addDays(date: string, days: number) {
  const [year, month, day] = date.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1, day + days));

  return `${target.getUTCFullYear()}-${pad(target.getUTCMonth() + 1)}-${pad(target.getUTCDate())}`;
}

// `YYYY-MM-DD` → `DD/MM/YYYY`, como lo muestra la app.
export function displayDate(date: string) {
  const [year, month, day] = date.split("-");

  return `${day}/${month}/${year}`;
}

// Elige un día en el popover del DatePicker / DateTimePicker que abre el botón `#<id>`.
export async function pickDate(page: Page, id: string, date: string) {
  const [year, month] = date.split("-").map(Number);

  await page.locator(`#${id}`).click();

  const popover = page.locator("[data-slot=popover-content]");

  await popover.getByLabel("Elegir el año").selectOption(String(year));
  await popover.getByLabel("Elegir el mes").selectOption(String(month - 1));
  await popover.locator(`td[data-day="${date}"]:not([data-outside="true"]) button`).click();
  await page.keyboard.press("Escape");
  await expect(popover).toBeHidden();
}

export async function selectAccount(page: Page, id: string, name: string) {
  await page.locator(`#${id}`).click();
  await page.getByRole("option", { name, exact: true }).click();
}

// Cuenta bancaria del test con un crédito inicial (el saldo lo mantiene el trigger).
export async function createBankAccount(
  supabase: SupabaseClient,
  name: string,
  balance: number
) {
  const { data, error } = await supabase.from("accounts").insert({ name }).select("id").single();

  if (error) {
    throw new Error(error.message);
  }

  if (balance > 0) {
    const { data: type } = await supabase
      .from("movement_types")
      .select("id")
      .neq("id", transferTypeId)
      .neq("id", investmentReturnTypeId)
      .limit(1)
      .single();

    const { error: movementError } = await supabase.from("movements").insert({
      account_id: data.id,
      movement_type_id: type!.id,
      description: `${name} saldo inicial`,
      amount: balance,
      type: "credit",
      date: `${todayInAsuncion()}T08:00:00`,
    });

    if (movementError) {
      throw new Error(movementError.message);
    }
  }

  return data.id as string;
}

export async function accountIdByName(supabase: SupabaseClient, name: string) {
  const { data, error } = await supabase.from("accounts").select("id").eq("name", name).single();

  if (error) {
    throw new Error(error.message);
  }

  return data.id as string;
}

export async function accountBalance(supabase: SupabaseClient, name: string) {
  const { data, error } = await supabase
    .from("accounts")
    .select("current_balance")
    .eq("name", name)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return Number(data.current_balance);
}

// Borra todas las cuentas que dejó el test (CASCADE se lleva movimientos y cda_terms).
export async function deleteAccountsLike(supabase: SupabaseClient, prefix: string) {
  await supabase.from("accounts").delete().like("name", `${prefix}%`);
}

export interface CdaInput {
  name: string;
  principal?: number;
  rate?: number;
  start?: string;
  maturity?: string;
  frequency?: string;
  payoutName?: string;
  fundingName?: string;
}

export async function fillCdaForm(page: Page, input: CdaInput) {
  await page.getByLabel("Nombre").fill(input.name);
  await page.locator("#kind").click();
  await page.getByRole("option", { name: "CDA", exact: true }).click();

  if (input.principal !== undefined) {
    await page.getByLabel("Capital", { exact: true }).fill(String(input.principal));
  }

  if (input.rate !== undefined) {
    await page.getByLabel("Tasa anual (%)").fill(String(input.rate));
  }

  if (input.frequency) {
    await page.locator("#interest_frequency").click();
    await page.getByRole("option", { name: input.frequency, exact: true }).click();
  }

  if (input.start) {
    await pickDate(page, "start_date", input.start);
  }

  if (input.maturity) {
    await pickDate(page, "maturity_date", input.maturity);
  }

  if (input.payoutName) {
    await selectAccount(page, "payout_account_id", input.payoutName);
  }

  if (input.fundingName) {
    await selectAccount(page, "funding_account_id", input.fundingName);
  }
}

export async function createCdaViaUi(page: Page, input: CdaInput) {
  await page.goto("/protected/investments/create");
  await fillCdaForm(page, input);
  await page.getByRole("button", { name: "Crear" }).click();
  await expect(page).toHaveURL(/\/protected\/investments$/, { timeout: 20_000 });
}

export async function createFundViaUi(page: Page, name: string) {
  await page.goto("/protected/investments/create");
  await page.getByLabel("Nombre").fill(name);
  await page.locator("#kind").click();
  await page.getByRole("option", { name: "Fondo mutuo", exact: true }).click();
  await page.getByRole("button", { name: "Crear" }).click();
  await expect(page).toHaveURL(/\/protected\/investments$/, { timeout: 20_000 });
}

// Fila de la tabla de escritorio de /protected/investments.
export const investmentRow = (page: Page, name: string) =>
  page.getByRole("row").filter({ hasText: name });

// La columna "Acciones" es un menú desplegable: se abre con "Acciones" y los ítems viven en un
// portal (rol `menuitem`), fuera de la fila.
export async function clickRowAction(row: Locator, name: string) {
  await row.getByRole("button", { name: "Acciones" }).click();
  await row.page().getByRole("menuitem", { name, exact: true }).click();
}

// Aporte o retiro a un fondo por la UI, desde la fila del fondo en /protected/investments.
export async function fundOperation(
  page: Page,
  fundName: string,
  direction: "in" | "out",
  bankName: string,
  amount: number,
  unitValue: number
) {
  await page.goto("/protected/investments");
  await clickRowAction(investmentRow(page, fundName), direction === "in" ? "Aportar" : "Retirar");
  await selectAccount(page, "bank_account_id", bankName);
  await page.getByLabel("Monto", { exact: true }).fill(String(amount));
  await page.getByLabel("Valor cuota", { exact: true }).fill(String(unitValue));
  await page
    .getByRole("button", { name: direction === "in" ? "Aportar" : "Retirar", exact: true })
    .click();
}
