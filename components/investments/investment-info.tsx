import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Banknote,
  CalendarCheck,
  Eye,
  Pencil,
  RefreshCw,
  TrashIcon,
} from "lucide-react";
import Link from "next/link";
import RowActionsMenu, { type RowAction } from "@/components/row-actions-menu";
import { Badge } from "@/components/ui/badge";
import { cdaStatus, cdaStatusLabels, isInterestDue } from "@/lib/investments/cda";
import { investmentKindLabel } from "@/lib/investments/kind";
import { todayInAppTimeZone } from "@/lib/dashboard/date-range";
import { withReturnTo } from "@/lib/return-to";
import type { Investment } from "@/lib/schemas/investments";
import { cn } from "@/lib/utils";

export function InvestmentKindBadge({ investment }: { investment: Investment }) {
  return <Badge variant="secondary">{investmentKindLabel(investment.kind)}</Badge>;
}

/** Badges de estado: CDA (Finalizado / Vencido / Cobro pendiente) y fondo (Falta valor cuota). */
export function InvestmentStatusBadges({ investment }: { investment: Investment }) {
  const today = todayInAppTimeZone();

  if (investment.kind === "cda") {
    const status = cdaStatus(investment, today);
    const due = status === "active" && isInterestDue(investment, today);

    return (
      <>
        {status !== "active" && (
          <Badge variant={status === "matured" ? "destructive" : "outline"}>
            {cdaStatusLabels[status]}
          </Badge>
        )}
        {due && <Badge variant="destructive">Cobro pendiente</Badge>}
      </>
    );
  }

  if ((investment.fund_missing_unit_values ?? 0) > 0) {
    return <Badge variant="destructive">Falta valor cuota</Badge>;
  }

  return null;
}

/**
 * Acciones que aplican a una inversión; `returnTo` es a donde vuelven los formularios después
 * de guardar. La comparten los íconos del detalle y el menú de la tabla.
 */
export function investmentActionItems(
  investment: Investment,
  returnTo: string,
  showDetail = true
): RowAction[] {
  const today = todayInAppTimeZone();
  const id = investment.account_id;
  const status = investment.kind === "cda" ? cdaStatus(investment, today) : null;
  const operationHref = withReturnTo(`/protected/investments/${id}/operation`, returnTo);
  const items: RowAction[] = [];

  if (showDetail) {
    items.push({ label: "Ver detalle", href: `/protected/investments/${id}`, icon: Eye });
  }

  if (investment.kind === "cda" && investment.next_interest_date && status !== "closed") {
    items.push({
      label: "Registrar cobro",
      href: withReturnTo(`/protected/investments/${id}/interest`, returnTo),
      icon: Banknote,
    });
  }

  if (status === "matured" && investment.payout_account_id) {
    const params = new URLSearchParams({
      fromAccountId: id,
      toAccountId: investment.payout_account_id,
      amount: String(investment.current_balance),
      description: `Vencimiento ${investment.name}`,
      returnTo: "/protected/investments",
    });

    items.push({
      label: "Registrar vencimiento",
      href: `/protected/transfers/create?${params.toString()}`,
      icon: CalendarCheck,
    });
  }

  if (investment.kind === "mutual_fund") {
    items.push(
      { label: "Aportar", href: `${operationHref}&direction=in`, icon: ArrowDownToLine },
      { label: "Retirar", href: `${operationHref}&direction=out`, icon: ArrowUpFromLine },
      {
        label: "Actualizar valor",
        href: withReturnTo(`/protected/investments/${id}/valuation`, returnTo),
        icon: RefreshCw,
      }
    );
  }

  items.push(
    { label: "Editar inversión", href: `/protected/investments/edit/${id}`, icon: Pencil },
    {
      label: "Eliminar inversión",
      href: withReturnTo(`/protected/accounts/delete/${id}`, "/protected/investments"),
      icon: TrashIcon,
      destructive: true,
    }
  );

  return items;
}

/** Acciones como fila de íconos (detalle de la inversión). */
export function InvestmentActions({
  investment,
  returnTo,
  showDetail = true,
}: {
  investment: Investment;
  returnTo: string;
  /** `false` en el propio detalle, donde el link no tiene sentido. */
  showDetail?: boolean;
}) {
  return (
    <>
      {investmentActionItems(investment, returnTo, showDetail).map((item) => {
        const Icon = item.icon;

        return (
          <Link
            key={item.label}
            aria-label={item.label}
            title={item.label}
            className={cn(
              "flex justify-center items-center rounded-md hover:text-white transition-colors duration-300 h-10 w-10",
              item.destructive ? "hover:bg-red-500" : "hover:bg-blue-500"
            )}
            href={item.href}
          >
            <Icon className="h-6 w-6" />
          </Link>
        );
      })}
    </>
  );
}

/** Acciones como menú desplegable (tabla de inversiones). */
export function InvestmentActionsMenu({
  investment,
  returnTo,
}: {
  investment: Investment;
  returnTo: string;
}) {
  return <RowActionsMenu items={investmentActionItems(investment, returnTo)} />;
}
