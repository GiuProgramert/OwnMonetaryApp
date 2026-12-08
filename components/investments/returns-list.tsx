import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { signedCurrency } from "@/lib/investments/fund";
import { formatMovementDate } from "@/lib/movements/datetime";
import type { InvestmentMovement } from "@/lib/schemas/investments";

interface Props {
  movements: InvestmentMovement[];
  emptyMessage: string;
  /** Muestra el valor cuota de cada ajuste (solo fondos). */
  showUnitValue?: boolean;
}

export default function ReturnsList({ movements, emptyMessage, showUnitValue }: Props) {
  if (movements.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyMessage}</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Fecha</TableHead>
          <TableHead>Cuenta</TableHead>
          <TableHead>Descripción</TableHead>
          <TableHead className="text-right">Monto</TableHead>
          {showUnitValue && <TableHead className="text-right">Valor cuota</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {movements.map((movement) => (
          <TableRow key={movement.id}>
            <TableCell className="whitespace-nowrap">{formatMovementDate(movement.date)}</TableCell>
            <TableCell>
              <div className="flex items-center gap-2">
                <div
                  style={{ backgroundColor: movement.accounts.color }}
                  className="w-3 h-3 rounded-full shrink-0"
                />
                <span>{movement.accounts.name}</span>
              </div>
            </TableCell>
            <TableCell>{movement.description}</TableCell>
            <TableCell className="text-right whitespace-nowrap">
              <Badge variant={movement.type === "credit" ? "secondary" : "outline"}>
                {signedCurrency(movement.type === "credit" ? movement.amount : -movement.amount)}
              </Badge>
            </TableCell>
            {showUnitValue && (
              <TableCell className="text-right">
                {movement.fund_unit_value?.toLocaleString("es-PY", { maximumFractionDigits: 6 }) ??
                  "—"}
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
