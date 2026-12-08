import type { Account, AccountKind } from "@/lib/schemas/accounts";
import type { InterestFrequency } from "@/lib/schemas/investments";

export function investmentKindLabel(kind: AccountKind): string {
  if (kind === "cda") {
    return "CDA";
  }

  if (kind === "mutual_fund") {
    return "Fondo mutuo";
  }

  return "Cuenta";
}

export const frequencyLabels: Record<InterestFrequency, string> = {
  monthly: "Mensual",
  quarterly: "Trimestral",
  semiannual: "Semestral",
  annual: "Anual",
  at_maturity: "Al vencimiento",
};

export function frequencyLabel(frequency: InterestFrequency): string {
  return frequencyLabels[frequency];
}

export function isInvestmentAccount(account: Pick<Account, "kind">): boolean {
  return account.kind !== "bank";
}
