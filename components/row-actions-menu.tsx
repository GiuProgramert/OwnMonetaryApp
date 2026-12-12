import { Ellipsis, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export interface RowAction {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Acciones destructivas (eliminar): van al final, separadas y en rojo. */
  destructive?: boolean;
}

interface Props {
  items: RowAction[];
}

/**
 * Columna "Acciones" de una tabla como menú desplegable: un botón "⋯" que abre la lista de
 * acciones con su descripción. Sin "use client": compone primitivas que ya son de cliente,
 * así que se usa directo desde las tablas (Server Components).
 */
export default function RowActionsMenu({ items }: Props) {
  if (items.length === 0) {
    return null;
  }

  const regular = items.filter((item) => !item.destructive);
  const destructive = items.filter((item) => item.destructive);

  const renderItem = (item: RowAction) => {
    const Icon = item.icon;

    return (
      // `asChild` + `Link`: el menú se cierra solo al navegar.
      <DropdownMenuItem key={item.label} asChild>
        <Link
          href={item.href}
          className={cn(
            "cursor-pointer",
            item.destructive && "text-red-500 focus:text-red-500"
          )}
        >
          <Icon />
          {item.label}
        </Link>
      </DropdownMenuItem>
    );
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Acciones">
          <Ellipsis className="h-5 w-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {regular.map(renderItem)}
        {regular.length > 0 && destructive.length > 0 && <DropdownMenuSeparator />}
        {destructive.map(renderItem)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
