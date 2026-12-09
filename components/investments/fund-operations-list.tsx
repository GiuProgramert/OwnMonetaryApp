"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import MovementTypeBadge from "@/components/movements/type-badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency } from "@/lib/dashboard/format";
import { formatUnits, unitsFor } from "@/lib/investments/fund";
import { formatMovementDate } from "@/lib/movements/datetime";
import type { InvestmentMovement } from "@/lib/schemas/investments";
import { updateFundUnitValue } from "@/lib/services/investments.client";
import { revalidatePathServer } from "@/lib/services/revalidate";

interface Props {
  fundId: string;
  operations: InvestmentMovement[];
}

function OperationRow({ fundId, operation }: { fundId: string; operation: InvestmentMovement }) {
  const router = useRouter();
  const [value, setValue] = useState(
    operation.fund_unit_value !== null ? String(operation.fund_unit_value) : ""
  );
  const [saving, setSaving] = useState(false);

  const signed = operation.type === "credit" ? operation.amount : -operation.amount;
  const unitValue = Number(value);
  const hasValue = value !== "" && unitValue > 0;

  const save = async () => {
    setSaving(true);

    try {
      await updateFundUnitValue(operation.id, unitValue);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo guardar el valor cuota");
      setSaving(false);
      return;
    }

    await revalidatePathServer(`/protected/investments/${fundId}`);
    await revalidatePathServer("/protected/investments");
    router.refresh();
    setSaving(false);
    toast.success("Valor cuota guardado");
  };

  return (
    <TableRow>
      <TableCell className="whitespace-nowrap">{formatMovementDate(operation.date)}</TableCell>
      <TableCell>{operation.description}</TableCell>
      <TableCell className="text-right whitespace-nowrap">
        {formatCurrency(operation.amount)}
      </TableCell>
      <TableCell>
        <MovementTypeBadge type={operation.type} />
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            step="any"
            className="w-32"
            aria-label={`Valor cuota de ${operation.description}`}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={saving || !hasValue}
            onClick={save}
          >
            Guardar
          </Button>
          {operation.fund_unit_value === null && (
            <Badge variant="destructive">Falta valor cuota</Badge>
          )}
        </div>
      </TableCell>
      <TableCell className="text-right whitespace-nowrap">
        {operation.fund_unit_value !== null
          ? formatUnits(unitsFor(signed, operation.fund_unit_value))
          : "—"}
      </TableCell>
    </TableRow>
  );
}

export default function FundOperationsList({ fundId, operations }: Props) {
  if (operations.length === 0) {
    return <p className="text-sm text-muted-foreground">No hay aportes ni retiros aún.</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Fecha</TableHead>
          <TableHead>Descripción</TableHead>
          <TableHead className="text-right">Monto</TableHead>
          <TableHead>Naturaleza</TableHead>
          <TableHead>Valor cuota</TableHead>
          <TableHead className="text-right">Cuotapartes</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {operations.map((operation) => (
          <OperationRow key={operation.id} fundId={fundId} operation={operation} />
        ))}
      </TableBody>
    </Table>
  );
}
