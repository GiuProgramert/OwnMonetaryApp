/**
 * Campo numérico con decimales en formato es-PY (`1.250,5`): `.` separa los
 * miles (lo pone el formato, nunca el usuario) y `,` separa los decimales.
 * Lógica pura, sin React, para `components/decimal-input.tsx`.
 */

export const DEFAULT_MAX_DECIMALS = 6;

export type DecimalInputResolution = {
  display: string;
  value: number | undefined;
};

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Normaliza lo que escribe el usuario: se conservan los dígitos y la primera
 * `,`; los `.` se descartan (son separadores de miles del propio formato).
 * Si el texto termina en `,`, la coma queda en `display` mientras se escribe.
 */
export function resolveDecimalInput(
  raw: string,
  maxDecimals = DEFAULT_MAX_DECIMALS
): DecimalInputResolution {
  const commaIndex = raw.indexOf(",");
  const hasSeparator = commaIndex !== -1 && maxDecimals > 0;
  const integerRaw = hasSeparator ? raw.slice(0, commaIndex) : raw;
  const fractionRaw = hasSeparator ? raw.slice(commaIndex + 1) : "";

  const integerDigits = integerRaw.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  const fractionDigits = fractionRaw.replace(/\D/g, "").slice(0, maxDecimals);

  if (!integerDigits && !hasSeparator) {
    return { display: "", value: undefined };
  }

  const integerPart = integerDigits || "0";
  const display = hasSeparator
    ? `${groupThousands(integerPart)},${fractionDigits}`
    : groupThousands(integerPart);
  const value = Number(`${integerPart}.${fractionDigits || "0"}`);

  return { display, value };
}

/**
 * Texto pegado: si no tiene `,` y tiene un solo `.` que no va seguido de
 * exactamente 3 dígitos (`1250.5`, `0.123456`), ese `.` es el decimal.
 * `1.250` se sigue leyendo como mil doscientos cincuenta.
 */
export function normalizePastedDecimal(text: string): string {
  const trimmed = text.trim();

  if (trimmed.includes(",")) {
    return trimmed;
  }

  const dots = trimmed.match(/\./g)?.length ?? 0;

  if (dots !== 1) {
    return trimmed;
  }

  const afterDot = trimmed.slice(trimmed.indexOf(".") + 1);

  if (/^\d{3}$/.test(afterDot)) {
    return trimmed;
  }

  return trimmed.replace(".", ",");
}

export function formatDecimal(
  value: number | undefined,
  maxDecimals = DEFAULT_MAX_DECIMALS
): string {
  if (value === undefined || Number.isNaN(value)) {
    return "";
  }

  return value.toLocaleString("es-PY", { maximumFractionDigits: maxDecimals });
}

/** Posición del cursor en `display` que conserva los dígitos/coma escritos antes de él. */
export function caretAfterDecimalFormat(
  raw: string,
  rawCaret: number,
  display: string
): number {
  const significant = /[\d,]/;
  const n = raw.slice(0, rawCaret).replace(/[^\d,]/g, "").length;

  if (n === 0) {
    return 0;
  }

  let count = 0;

  for (let i = 0; i < display.length; i++) {
    if (significant.test(display[i])) {
      count++;

      if (count === n) {
        return i + 1;
      }
    }
  }

  return display.length;
}
