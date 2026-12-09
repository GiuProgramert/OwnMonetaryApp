import { Badge } from "@/components/ui/badge";

/** Badge Crédito / Débito de un movimiento (columna "Naturaleza"). */
export default function MovementTypeBadge({ type }: { type: "credit" | "debit" }) {
  return (
    <Badge variant={type === "credit" ? "default" : "destructive"}>
      {type === "credit" ? "Crédito" : "Débito"}
    </Badge>
  );
}
