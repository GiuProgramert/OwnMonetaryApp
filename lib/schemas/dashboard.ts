export type DashboardFilter = {
  accountId: string | undefined;
  startDate: string | undefined;
  endDate: string | undefined;
};

/** `available` = cuentas bancarias (`kind = 'bank'`); `invested` = CDA y fondos. */
export type BalanceGroup = "available" | "invested";

export type AccountBalanceSlice = {
  id: string;
  name: string;
  color: string;
  balance: number;
  percentage: number;
  group: BalanceGroup;
};

export type AccountsBalanceDistribution = {
  /** Ordenadas por grupo: primero las disponibles, después las inversiones. */
  slices: AccountBalanceSlice[];
  total: number;
  availableTotal: number;
  investedTotal: number;
  hasNonPositive: boolean;
};

export type ExpenseByType = {
  movement_type_id: string;
  name: string;
  color: string;
  total: number;
  percentage: number;
};

export type MonthlyFlow = {
  month: string;
  monthLabel: string;
  income: number;
  expense: number;
  net: number;
};

export type DailyExpensesFilter = {
  accountId: string | undefined;
  startDate: string;
  endDate: string;
  showAllTypes: boolean;
};

export type DailyExpensesSeries = {
  id: string;
  name: string;
  color: string;
  total: number;
};

/**
 * Un día del gráfico: `total` es el gasto del día y cada `[seriesId]` (id del tipo u `"otros"`)
 * el segmento de ese tipo en la barra apilada.
 */
export type DailyExpensesPoint = {
  day: string;
  dayLabel: string;
  total: number;
  [seriesId: string]: string | number;
};

export type DailyExpenses = {
  series: DailyExpensesSeries[];
  points: DailyExpensesPoint[];
  groupedCount: number;
};
