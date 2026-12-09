import { formatCurrency } from "@/lib/dashboard/format";

/** Cuotapartes de un monto a un valor cuota (sin redondear). */
export function unitsFor(amount: number, unitValue: number): number {
  if (!unitValue || unitValue <= 0) {
    return 0;
  }

  return amount / unitValue;
}

/** Valor en guaraníes de unas cuotapartes, redondeado a entero (igual que `register_fund_valuation`). */
export function valueFor(units: number, unitValue: number): number {
  return Math.round(units * unitValue);
}

export function formatUnits(units: number): string {
  return units.toLocaleString("es-PY", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
}

/** `+Gs. 100.000` / `-Gs. 400.000` / `Gs. 0`. */
export function signedCurrency(amount: number): string {
  if (amount > 0) {
    return `+${formatCurrency(amount)}`;
  }

  if (amount < 0) {
    return `-${formatCurrency(Math.abs(amount))}`;
  }

  return formatCurrency(0);
}
