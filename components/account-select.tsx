"use client";

import { Account, AccountKind } from "@/lib/schemas/accounts";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Props {
  id?: string;
  accounts: (Pick<Account, "id" | "name" | "color"> & { kind?: AccountKind })[];
  value: string | undefined;
  onChange: (value: string) => void;
  placeholder?: string;
  allLabel?: string;
  excludeId?: string;
}

type SelectableAccount = Props["accounts"][number];

function AccountOption({ account }: { account: SelectableAccount }) {
  return (
    <SelectItem value={account.id} title={account.name}>
      <div className="flex min-w-0 items-center gap-2">
        <div
          style={{ backgroundColor: account.color }}
          className="w-3 h-3 rounded-full shrink-0"
        />
        <span className="truncate">{account.name}</span>
      </div>
    </SelectItem>
  );
}

export default function AccountSelect({
  id,
  accounts,
  value,
  onChange,
  placeholder = "Selecciona una cuenta",
  allLabel,
  excludeId,
}: Props) {
  const visible = accounts.filter((account) => account.id !== excludeId);
  const hasInvestments = visible.some((account) => account.kind && account.kind !== "bank");
  const banks = visible.filter((account) => !account.kind || account.kind === "bank");
  const investments = visible.filter((account) => account.kind && account.kind !== "bank");

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="max-w-[calc(100vw-2rem)]">
        {allLabel && <SelectItem value="all">{allLabel}</SelectItem>}
        {hasInvestments ? (
          <>
            {banks.length > 0 && (
              <SelectGroup>
                <SelectLabel>Cuentas</SelectLabel>
                {banks.map((account) => (
                  <AccountOption key={account.id} account={account} />
                ))}
              </SelectGroup>
            )}
            <SelectGroup>
              <SelectLabel>Inversiones</SelectLabel>
              {investments.map((account) => (
                <AccountOption key={account.id} account={account} />
              ))}
            </SelectGroup>
          </>
        ) : (
          visible.map((account) => <AccountOption key={account.id} account={account} />)
        )}
      </SelectContent>
    </Select>
  );
}
