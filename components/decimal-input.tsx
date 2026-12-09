"use client";

import { Input } from "@/components/ui/input";
import {
  DEFAULT_MAX_DECIMALS,
  caretAfterDecimalFormat,
  formatDecimal,
  normalizePastedDecimal,
  resolveDecimalInput,
} from "@/lib/amounts/decimal";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

interface Props {
  id?: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  onBlur?: () => void;
  disabled?: boolean;
  className?: string;
  maxDecimals?: number;
  "aria-label"?: string;
}

/**
 * Número con decimales formateado en es-PY (`1.250,5`), p. ej. el valor cuota
 * de un fondo. A diferencia de `AmountInput` (montos enteros en guaraníes) no
 * tiene calculadora. La tecla `.` escribe la coma decimal: los puntos de miles
 * los pone el formato.
 */
export default function DecimalInput({
  id,
  value,
  onChange,
  onBlur,
  disabled,
  className,
  maxDecimals = DEFAULT_MAX_DECIMALS,
  "aria-label": ariaLabel,
}: Props) {
  const [display, setDisplay] = useState(formatDecimal(value, maxDecimals));
  const [pendingCaret, setPendingCaret] = useState<{ position: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastEmitted = useRef<number | undefined>(value);

  useEffect(() => {
    if (value === lastEmitted.current) {
      return;
    }
    lastEmitted.current = value;
    setDisplay(formatDecimal(value, maxDecimals));
  }, [value, maxDecimals]);

  useLayoutEffect(() => {
    if (pendingCaret && document.activeElement === inputRef.current) {
      inputRef.current?.setSelectionRange(pendingCaret.position, pendingCaret.position);
    }
  }, [pendingCaret]);

  const applyRaw = (raw: string, rawCaret: number) => {
    const resolved = resolveDecimalInput(raw, maxDecimals);

    setDisplay(resolved.display);
    setPendingCaret({ position: caretAfterDecimalFormat(raw, rawCaret, resolved.display) });
    lastEmitted.current = resolved.value;
    onChange(resolved.value);
  };

  const replaceSelection = (text: string) => {
    const input = inputRef.current;
    const start = input?.selectionStart ?? display.length;
    const end = input?.selectionEnd ?? display.length;
    applyRaw(display.slice(0, start) + text + display.slice(end), start + text.length);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "." && e.key !== "Decimal") {
      return;
    }
    e.preventDefault();

    if (maxDecimals > 0 && !display.includes(",")) {
      replaceSelection(",");
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    replaceSelection(normalizePastedDecimal(e.clipboardData.getData("text")));
  };

  return (
    <Input
      id={id}
      ref={inputRef}
      inputMode="decimal"
      autoComplete="off"
      className={className}
      aria-label={ariaLabel}
      value={display}
      disabled={disabled}
      onChange={(e) =>
        applyRaw(e.target.value, e.target.selectionStart ?? e.target.value.length)
      }
      onKeyDown={handleKeyDown}
      onPaste={handlePaste}
      onBlur={() => {
        // Ordena lo que quedó a medio escribir (`1.250,` → `1.250`).
        setDisplay(formatDecimal(lastEmitted.current, maxDecimals));
        onBlur?.();
      }}
    />
  );
}
