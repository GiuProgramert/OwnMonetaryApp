import { formatMovementDate } from "@/lib/movements/datetime";
import { debtKindOptions, type DebtStatus } from "@/lib/schemas/debts";
import { typeOptions, type Movement } from "@/lib/schemas/movements";

type PromptRange = { startDate: string; endDate: string };

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Período del prompt de IA. Sin ninguna fecha: mes de `today`; solo `startDate`: hasta `today`;
 * solo `endDate`: desde el día 1 de su mes. No usa `resolveDateRange` (ver el plan). Pura:
 * `today` es `YYYY-MM-DD`.
 */
export function resolvePromptRange(
  params: { startDate?: string; endDate?: string },
  today: string
): PromptRange {
  const { startDate, endDate } = params;

  if (startDate && endDate) {
    return { startDate, endDate };
  }

  if (startDate) {
    return { startDate, endDate: today };
  }

  if (endDate) {
    return { startDate: `${endDate.slice(0, 7)}-01`, endDate };
  }

  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const lastDay = new Date(year, month, 0).getDate();

  return {
    startDate: `${today.slice(0, 7)}-01`,
    endDate: `${today.slice(0, 7)}-${pad(lastDay)}`,
  };
}

const formatAmount = (value: number) => value.toLocaleString("es-PY");

function escapeCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r\n|\r|\n/g, " ");
}

function natureLabel(movement: Movement): string {
  const label = typeOptions.find((option) => option.value === movement.type)?.label ?? movement.type;

  // La marca sale solo de `transfer_id`, nunca de la descripción ni del tipo.
  if (movement.transfer_id !== null) {
    return `${label} (transferencia entre cuentas propias)`;
  }

  return label;
}

function debtLine(debt: DebtStatus): string {
  const kindLabel = debtKindOptions.find((option) => option.value === debt.kind)?.label ?? debt.kind;
  let status = "";

  if (debt.finished) {
    status = "Finalizada.";
  } else if (debt.next_due_date) {
    status = `Próximo vencimiento: ${formatMovementDate(debt.next_due_date)}.`;
  }

  let body: string;

  if (debt.kind === "installments") {
    body = `cuota de Gs. ${formatAmount(debt.amount)}, ${debt.paid_installments ?? 0}/${debt.total_installments ?? 0} cuotas pagadas, faltan Gs. ${formatAmount(debt.remaining_amount ?? 0)}.`;
  } else {
    body = `Gs. ${formatAmount(debt.amount)} por período${debt.amount_mode === "variable" ? ", monto variable" : ""}.`;
  }

  return `- ${debt.name} (${kindLabel}): ${body}${status ? ` ${status}` : ""}`;
}

export function buildMovementsPrompt(input: {
  range: PromptRange;
  accountName: string | null;
  movementTypeName: string | null;
  movements: Movement[];
  truncated: boolean;
  totals: { income: number; expense: number; net: number };
  debts: DebtStatus[];
}): string {
  const { range, accountName, movementTypeName, movements, truncated, totals, debts } = input;
  const lines: string[] = [];

  lines.push(
    "Sos un asesor de finanzas personales. Analizá mis movimientos de este período y respondé en español.",
    "",
    "## Qué quiero que analices",
    "1. Resumen del período: ingresos, egresos y balance, y qué los explica.",
    "2. En qué se va la plata: los tipos de movimiento con más egresos y su peso sobre el total.",
    "3. Gastos recurrentes o pequeños gastos frecuentes que sumados pesan.",
    "4. Deudas: cuánto de los egresos se fue en pagos de deudas y cuánto falta pagar.",
    "5. Recomendaciones concretas para mejorar mi situación el próximo período.",
    "",
    "## Cómo leer los datos",
    "- Los montos están en guaraníes (Gs.), sin decimales; el punto separa los miles.",
    '- Naturaleza "Crédito" = entra plata a la cuenta; "Débito" = sale plata de la cuenta.',
    '- "(transferencia entre cuentas propias)" marca un traspaso entre mis propias cuentas: no es ingreso ni gasto.',
    '- Un movimiento sin esa marca es un ingreso o gasto real aunque su descripción diga "transferencia" (por ejemplo, una transferencia a otra persona).',
    '- La columna "Deuda" indica que ese movimiento es un pago de esa deuda; el detalle está en "Deudas involucradas".',
    "",
    "## Filtros",
    `- Período: ${formatMovementDate(range.startDate)} al ${formatMovementDate(range.endDate)}`,
    `- Cuenta: ${accountName ?? "Todas las cuentas"}`,
    `- Tipo de movimiento: ${movementTypeName ?? "Todos los tipos"}`,
    `- Movimientos incluidos: ${movements.length}`
  );

  if (truncated) {
    lines.push(
      `- Atención: el período tiene más movimientos de los que se incluyen; solo están los primeros ${movements.length}, en orden de fecha. Los totales sí son completos.`
    );
  }

  lines.push(
    "",
    "## Totales del período",
    `- Ingresos: Gs. ${formatAmount(totals.income)}`,
    `- Egresos: Gs. ${formatAmount(totals.expense)}`,
    `- Balance neto: Gs. ${formatAmount(totals.net)}`
  );

  lines.push(
    accountName !== null
      ? "- Estos totales incluyen las transferencias entre cuentas propias que entraron o salieron de esta cuenta."
      : "- Estos totales no incluyen las transferencias entre cuentas propias."
  );

  lines.push(
    "",
    "## Movimientos",
    "| Fecha | Descripción | Cuenta | Tipo de movimiento | Naturaleza | Monto | Deuda |",
    "| --- | --- | --- | --- | --- | --- | --- |"
  );

  for (const movement of movements) {
    lines.push(
      `| ${formatMovementDate(movement.date)} | ${escapeCell(movement.description)} | ${escapeCell(movement.accounts.name)} | ${escapeCell(movement.movement_types.name)} | ${natureLabel(movement)} | ${formatAmount(movement.amount)} | ${movement.debts ? escapeCell(movement.debts.name) : "—"} |`
    );
  }

  const debtIds = new Set(
    movements.map((movement) => movement.debts?.id).filter((id): id is string => Boolean(id))
  );

  if (debtIds.size > 0) {
    lines.push("", "## Deudas involucradas");

    for (const debt of debts) {
      if (debtIds.has(debt.id)) {
        lines.push(debtLine(debt));
      }
    }
  }

  return lines.join("\n");
}
