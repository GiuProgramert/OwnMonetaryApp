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
import { Badge } from "@/components/ui/badge";
import { cdaStatus, cdaStatusLabels, isInterestDue } from "@/lib/investments/cda";
import { investmentKindLabel } from "@/lib/investments/kind";
import { todayInAppTimeZone } from "@/lib/dashboard/date-range";
import { withReturnTo } from "@/lib/return-to";
import type { Investment } from "@/lib/schemas/investments";

const iconLink =
  "flex justify-center items-center rounded-md hover:bg-blue-500 hover:text-white transition-colors duration-300 h-10 w-10";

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

/** Acciones de una inversión; `returnTo` es a donde vuelven los formularios después de guardar. */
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
  const today = todayInAppTimeZone();
  const id = investment.account_id;
  const status = investment.kind === "cda" ? cdaStatus(investment, today) : null;

  const maturityHref = (() => {
    if (!investment.payout_account_id) {
      return null;
    }

    const params = new URLSearchParams({
      fromAccountId: id,
      toAccountId: investment.payout_account_id,
      amount: String(investment.current_balance),
      description: `Vencimiento ${investment.name}`,
      returnTo: "/protected/investments",
    });

    return `/protected/transfers/create?${params.toString()}`;
  })();

  return (
    <>
      {showDetail && (
        <Link
          aria-label="Ver detalle"
          title="Ver detalle"
          className={iconLink}
          href={`/protected/investments/${id}`}
        >
          <Eye className="h-6 w-6" />
        </Link>
      )}
      {investment.kind === "cda" && investment.next_interest_date && status !== "closed" && (
        <Link
          aria-label="Registrar cobro"
          title="Registrar cobro"
          className={iconLink}
          href={withReturnTo(`/protected/investments/${id}/interest`, returnTo)}
        >
          <Banknote className="h-6 w-6" />
        </Link>
      )}
      {status === "matured" && maturityHref && (
        <Link
          aria-label="Registrar vencimiento"
          title="Registrar vencimiento"
          className={iconLink}
          href={maturityHref}
        >
          <CalendarCheck className="h-6 w-6" />
        </Link>
      )}
      {investment.kind === "mutual_fund" && (
        <>
          <Link
            aria-label="Aportar"
            title="Aportar"
            className={iconLink}
            href={`${withReturnTo(`/protected/investments/${id}/operation`, returnTo)}&direction=in`}
          >
            <ArrowDownToLine className="h-6 w-6" />
          </Link>
          <Link
            aria-label="Retirar"
            title="Retirar"
            className={iconLink}
            href={`${withReturnTo(`/protected/investments/${id}/operation`, returnTo)}&direction=out`}
          >
            <ArrowUpFromLine className="h-6 w-6" />
          </Link>
          <Link
            aria-label="Actualizar valor"
            title="Actualizar valor"
            className={iconLink}
            href={withReturnTo(`/protected/investments/${id}/valuation`, returnTo)}
          >
            <RefreshCw className="h-6 w-6" />
          </Link>
        </>
      )}
      <Link
        aria-label="Editar inversión"
        title="Editar inversión"
        className={iconLink}
        href={`/protected/investments/edit/${id}`}
      >
        <Pencil className="h-6 w-6" />
      </Link>
      <Link
        aria-label="Eliminar inversión"
        title="Eliminar inversión"
        className="flex justify-center items-center rounded-md hover:bg-red-500 hover:text-white transition-colors duration-300 h-10 w-10"
        href={withReturnTo(`/protected/accounts/delete/${id}`, "/protected/investments")}
      >
        <TrashIcon className="h-6 w-6" />
      </Link>
    </>
  );
}
