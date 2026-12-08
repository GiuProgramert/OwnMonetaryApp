import type { Investment } from "@/lib/schemas/investments";

/** Meses que cubre cada cobro; con `at_maturity`, los meses entre inicio y vencimiento. */
export function frequencyMonths(
  frequency: NonNullable<Investment["interest_frequency"]>,
  startDate?: string,
  maturityDate?: string
): number {
  switch (frequency) {
    case "monthly":
      return 1;
    case "quarterly":
      return 3;
    case "semiannual":
      return 6;
    case "annual":
      return 12;
    default: {
      if (!startDate || !maturityDate) {
        return 12;
      }

      const [sy, sm, sd] = startDate.split("-").map(Number);
      const [my, mm, md] = maturityDate.split("-").map(Number);
      let months = (my - sy) * 12 + (mm - sm);

      if (md < sd) {
        months -= 1;
      }

      return Math.max(months, 1);
    }
  }
}

type CdaTerms = Pick<
  Investment,
  "principal" | "annual_rate" | "interest_frequency" | "start_date" | "maturity_date"
>;

/** Interés estimado de un período: capital × tasa anual / 100 × meses / 12, en guaraníes. */
export function estimateInterest(terms: CdaTerms): number {
  if (
    terms.principal === null ||
    terms.annual_rate === null ||
    terms.interest_frequency === null
  ) {
    return 0;
  }

  const months = frequencyMonths(
    terms.interest_frequency,
    terms.start_date ?? undefined,
    terms.maturity_date ?? undefined
  );

  return Math.round(((terms.principal * terms.annual_rate) / 100) * (months / 12));
}

export type CdaStatus = "closed" | "matured" | "active";

/** `today` es `YYYY-MM-DD` de `todayInAppTimeZone()`. */
export function cdaStatus(
  investment: Pick<Investment, "current_balance" | "maturity_date">,
  today: string
): CdaStatus {
  if (investment.current_balance <= 0) {
    return "closed";
  }

  if (investment.maturity_date !== null && investment.maturity_date <= today) {
    return "matured";
  }

  return "active";
}

export const cdaStatusLabels: Record<CdaStatus, string> = {
  closed: "Finalizado",
  matured: "Vencido",
  active: "Vigente",
};

export function isInterestDue(
  investment: Pick<Investment, "next_interest_date">,
  today: string
): boolean {
  return investment.next_interest_date !== null && investment.next_interest_date <= today;
}
