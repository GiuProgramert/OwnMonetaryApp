"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { formatMovementDate } from "@/lib/movements/datetime";
import { generateMovementsPrompt } from "@/lib/services/movements.prompt-actions";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "empty" }
  | { status: "ready"; truncated: boolean };

export default function MovementsAiPromptDialog({
  accountId,
  movementTypeId,
  startDate,
  endDate,
}: {
  accountId: string | undefined;
  movementTypeId: string | undefined;
  startDate: string;
  endDate: string;
}) {
  const [state, setState] = useState<State>({ status: "idle" });
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const requestId = useRef(0);
  const copiedTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimeout.current) {
        clearTimeout(copiedTimeout.current);
      }
    };
  }, []);

  async function generate() {
    const id = ++requestId.current;
    setState({ status: "loading" });
    setText("");
    setCopied(false);
    setCopyError(false);

    try {
      const result = await generateMovementsPrompt({
        accountId,
        movementTypeId,
        startDate,
        endDate,
      });

      if (id !== requestId.current) {
        return;
      }

      if (!result.ok) {
        setState({ status: "error", message: result.error });
      } else if (result.prompt === null) {
        setState({ status: "empty" });
      } else {
        setText(result.prompt);
        setState({ status: "ready", truncated: result.truncated });
      }
    } catch {
      if (id === requestId.current) {
        setState({ status: "error", message: "No se pudo generar el prompt" });
      }
    }
  }

  function handleOpenChange(open: boolean) {
    if (open) {
      void generate();
    } else {
      requestId.current++;
    }
  }

  async function handleCopy() {
    setCopyError(false);

    try {
      if (!navigator.clipboard) {
        throw new Error("clipboard unavailable");
      }

      await navigator.clipboard.writeText(text);
      setCopied(true);

      if (copiedTimeout.current) {
        clearTimeout(copiedTimeout.current);
      }

      copiedTimeout.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      textareaRef.current?.select();
      setCopyError(true);
    }
  }

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Sparkles />
          <span>Analizar con IA</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Prompt para analizar tus movimientos</DialogTitle>
          <DialogDescription>
            Período: {formatMovementDate(startDate)} al {formatMovementDate(endDate)}. Copialo y
            pegalo en tu agente de IA.
          </DialogDescription>
        </DialogHeader>

        {(state.status === "loading" || state.status === "idle") && (
          <Skeleton className="h-72 w-full" />
        )}

        {state.status === "empty" && (
          <p className="text-sm text-muted-foreground">
            No hay movimientos para analizar con estos filtros.
          </p>
        )}

        {state.status === "error" && (
          <p className="text-sm text-destructive">{state.message}</p>
        )}

        {state.status === "ready" && (
          <div className="space-y-3">
            {state.truncated && (
              <p className="text-sm text-muted-foreground">
                El período tiene más de 1000 movimientos: el prompt incluye solo los primeros 1000.
              </p>
            )}
            <Textarea
              ref={textareaRef}
              aria-label="Prompt"
              className="h-72 font-mono text-xs"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" onClick={handleCopy}>
                {copied ? <Check /> : <Copy />}
                <span>{copied ? "¡Copiado!" : "Copiar"}</span>
              </Button>
              {copyError && (
                <p className="text-sm text-muted-foreground">
                  No se pudo copiar automáticamente: el texto quedó seleccionado, copialo a mano.
                </p>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
