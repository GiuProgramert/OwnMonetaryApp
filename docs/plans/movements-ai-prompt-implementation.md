# Plan: prompt para analizar los movimientos con un agente de IA

**Fecha:** 2026-12-12
**Estado:** implementado y probado (2026-12-12) — sin commitear; ver *Notas de cierre*

## Objetivo

En `/protected/movements` hay un botón "Analizar con IA" que abre un diálogo con un prompt listo
para pegar en un agente de IA (ChatGPT, Claude, etc.). El prompt contiene los movimientos que
coinciden con los filtros que el usuario tiene seleccionados (cuenta, tipo de movimiento, período;
**mes actual si no eligió período**), con su naturaleza crédito/débito, su tipo de movimiento y la
deuda a la que pertenecen, más los totales del período y el estado de las deudas involucradas. El
usuario puede editar el texto en el diálogo y copiarlo con un botón.

## Cómo ejecutar este plan

> Este plan se ejecuta con la skill `ejecutar-plan`: un **orquestador** lanza al agente
> `implementador`, que escribe el código, y después al agente `tester`, que lo prueba en el
> navegador contra *Criterios de prueba* y deja los tests en `e2e/`. Las incidencias vuelven al
> implementador a través del orquestador hasta que todo pase.
>
> **Implementador:**
>
> - **Verificá antes de arrancar que lo que este plan afirma del código siga siendo cierto.** Tiene
>   fecha; los archivos, funciones y componentes que nombra pueden haber cambiado desde entonces.
> - **Seguí el orden de las fases.** Cada una se apoya en la anterior; donde el orden no importa,
>   está dicho.
> - **Si la realidad contradice al plan, pará y reportáselo al orquestador**, que le pregunta al
>   usuario. Un plan equivocado en un punto se corrige en dos minutos; una solución improvisada
>   alrededor del error se descubre semanas después.
> - **No amplíes el alcance.** Lo que no está en un punto, no entra — y lo que está en *Fuera de
>   alcance* se descartó a propósito, con motivo. Si algo parece faltar, reportalo antes de agregarlo.
> - **Respetá los puntos marcados *(opcional)*:** son opcionales de verdad.
> - **Marcá `[x]` apenas terminás cada punto** y actualizá el **Estado** del encabezado. Un punto
>   que quede sin hacer se deja en `[ ]` con el motivo escrito ahí mismo — nunca se borra.
> - **No escribas tests e2e, ni el Registro de ejecución, ni las Notas de cierre.**
>
> **Tester:** verificá cada criterio `P.n` de *Criterios de prueba* que cubra los puntos de la
> ronda, escribilo como test en `e2e/` nombrado con su id, y no modifiques el código de la app.
>
> **Orquestador:** llevá el *Registro de ejecución* y, al terminar, escribí las **Notas de
> cierre**: qué se desvió del plan y por qué, qué quedó sin hacer, qué se verificó y **qué no se
> pudo verificar**. Lo último es lo más valioso de la sección y lo primero que se omite.

## Contexto

### Lo que ya existe y hay que reusar

- **`getCalendarMovements`** (`lib/services/movements.ts`) — lectura sin paginar de un rango
  (`accountId`, `movementTypeId`, `startDate`, `endDate` obligatorios), orden `date asc,
  created_at asc`, tope `CALENDAR_MAX_ROWS` (1000) y bandera `truncated`. Selecciona
  `MOVEMENT_COLUMNS`, que ya trae `type`, `transfer_id`, `accounts(name)`, `movement_types(name)` y
  `debts(id,name)`. **Es exactamente la lectura que necesita el prompt: se reutiliza tal cual**, sin
  copiarla ni renombrarla (el nombre dice "calendario", pero el contrato es "rango sin paginar").
- **`getMovementsTotals`** (`lib/services/movements.ts`) — la RPC `get_movements_totals` que ya
  alimenta las tarjetas Ingresos / Egresos / Balance neto de `components/movements/totals.tsx`.
- **`getDebts`** (`lib/services/debts.ts`) — `DebtStatus[]` vía `get_debts_status`, con
  `kind`, `paid_installments`, `total_installments`, `remaining_amount`, `next_due_date`,
  `finished`, calculados al leer.
- **`getAccountById`** (`lib/services/accounts.ts`) y **`getMovementTypeById`**
  (`lib/services/movement-types.ts`) — para los nombres de los filtros en el encabezado del prompt.
- **`resolveAccountFilter`** (`lib/accounts/primary.ts`) — la página ya lo llama; su `accountId`
  (uuid | `undefined`) es lo que se pasa al diálogo.
- **`resolveCalendarWeek`** (`lib/movements/calendar.ts`) — la página ya lo llama en la vista
  calendario; su `startDate`/`endDate` es la semana visible.
- **`todayInAppTimeZone`** (`lib/dashboard/date-range.ts`) — "hoy" en `America/Asuncion`.
- **`formatMovementDate`** (`lib/movements/datetime.ts`) — `"26/09/2026"` o
  `"26/09/2026, 14:30"`; con un `YYYY-MM-DD` devuelve solo la fecha.
- **`typeOptions`** (`lib/schemas/movements.ts`) — etiquetas "Crédito"/"Débito";
  **`debtKindOptions`** (`lib/schemas/debts.ts`) — "Servicio"/"En cuotas".
- **`Dialog`** (`components/ui/dialog.tsx`), **`Button`**, **`Skeleton`** — primitivas existentes.
- **`lib/services/movements.import-actions.ts`** — molde de Server Action en archivo propio con
  `"use server"` a nivel de módulo (el comentario de `getExistingExternalIds` en
  `lib/services/movements.ts` explica por qué tiene que ser un archivo aparte).

### Restricciones

1. **La lista de movimientos sin período muestra todo el historial; el prompt no.**
   `app/protected/movements/page.tsx` pasa `startDate`/`endDate` tal cual, sin default. El usuario
   pidió que el prompt, sin período elegido, use el **mes actual**. Consecuencia: la tabla y el
   prompt pueden no coincidir, así que el diálogo **tiene que mostrar el período usado** (3.1).
2. **La tabla pagina de a 25** (`getMovements`); el prompt necesita todas las filas del período.
   Por eso se usa `getCalendarMovements`, no `getMovements`.
3. **PostgREST corta en 1000 filas** (`db.max_rows`). Un período con más movimientos sale
   truncado; `truncated` lo avisa y el prompt y el diálogo lo dicen (2.2, 3.1). Los totales vienen
   de la RPC, así que **no** se truncan — por eso se incluyen (2.4) en vez de dejar que el agente
   sume.
4. **No existe `components/ui/textarea.tsx`.** Hay que agregarlo con `shadcn add` (1.1).
5. **En la vista calendario el filtro "Período" está oculto** y el período es la semana visible
   (`resolveCalendarWeek`); los totales de la página ya usan esa semana.
6. **Una transferencia entre cuentas propias se reconoce solo por `movements.transfer_id`.** Son
   dos filas (débito en el origen, crédito en el destino) con el tipo fijo `Transferencia`. El
   usuario además carga movimientos normales cuya descripción dice "transferencia" (por ejemplo,
   una transferencia a un amigo): esos son gastos/ingresos reales, sin `transfer_id`. Los aportes y
   retiros de fondos mutuos también son transferencias (`create_fund_operation` llama a
   `create_transfer`).
7. **`get_movements_totals` cuenta las transferencias solo con cuenta filtrada**
   (`docs/database.md#transferencias-entre-cuentas`): con una cuenta, la entrante suma a Ingresos y
   la saliente a Egresos; con "Todas las cuentas" se excluyen. El texto de los totales en el prompt
   tiene que decir cuál de los dos casos aplica (2.4).
8. **Sin cambios de base.** No hay tablas, columnas ni RPC nuevas.

## Decisiones tomadas

- **Vista calendario: el prompt usa la semana visible.** Es lo que muestran los totales de la
  página en esa vista, y es lo que el usuario está mirando. Alternativas descartadas: ocultar el
  botón en el calendario (se pierde la función) o usar el mes actual (contradice la pantalla).
  Impacta en 4.1.
- **Las transferencias entre cuentas propias se incluyen, marcadas, y la marca sale únicamente de
  `transfer_id`.** Con una cuenta filtrada, una transferencia es plata que de verdad sale o entra de
  esa cuenta, y excluirla deja al agente sin ver, por ejemplo, lo que se mandó a ahorro. El usuario
  aclaró que también registra como movimiento normal transferencias a terceros (a un amigo) con
  "transferencia" en la descripción: esas **no** son transferencias de la app y tienen que leerse
  como gasto/ingreso real. Por eso: (a) la marca nunca se infiere del texto de la descripción ni del
  nombre del tipo, solo de `transfer_id !== null`; (b) la marca dice explícitamente "transferencia
  entre cuentas propias"; (c) el prompt instruye al agente que un movimiento sin esa marca es real
  aunque su descripción diga "transferencia". Contrapartida: con "Todas las cuentas" cada
  transferencia aparece en dos filas que se cancelan; el prompt lo explica. Impacta en 2.2 y 2.6.
- **Se incluyen los totales del período (2.4) y la sección "Deudas involucradas" (2.5).** Propuestas
  del planificador que el usuario aceptó: los totales evitan que el agente sume cientos de filas (y
  no se truncan, restricción 3); la sección de deudas es la que permite "tener en cuenta la deuda"
  — con solo el nombre el agente no sabe cuánto falta pagar.
- **El prompt se genera al abrir el diálogo, con una Server Action, no al renderizar la página.**
  Renderizarlo en la página leería hasta 1000 filas y las deudas en cada visita a movimientos. La
  contrapartida es un instante de carga al abrir el diálogo (un `Skeleton`).
- **El período se resuelve en el servidor (la página) y viaja como prop**, igual que
  `accountFilter`: el diálogo no relee la URL. Si la leyera, en la vista calendario o sin período
  se desincronizaría de lo que dice la página.
- **La tabla de datos del prompt es Markdown**, con montos sin `Gs.` y con separador de miles
  es-PY (`150.000`); el encabezado aclara que son guaraníes enteros y que el punto separa miles.
  Markdown lo leen bien todos los agentes; CSV con `;` era la alternativa, pero se lee peor pegado
  en un chat.
- **El textarea es editable** y "Copiar" copia su contenido actual, con las ediciones del usuario.
  Cada vez que se abre el diálogo se regenera desde cero (se descartan las ediciones anteriores).
- **Sin movimientos no hay prompt:** el diálogo muestra un mensaje y no ofrece copiar. Mandar a un
  agente un prompt sin datos no sirve para nada.
- **Período parcial:** solo "Desde" ⇒ hasta hoy; solo "Hasta" ⇒ desde el día 1 de ese mes; ninguno
  ⇒ mes actual. `resolveDateRange` (`lib/dashboard/date-range.ts`) no sirve: con una sola fecha cae
  al mes actual y descartaría la que eligió el usuario, y calcula el mes con `new Date()` del
  proceso, no con `todayInAppTimeZone()`.

## Arquitectura

```
app/protected/movements/page.tsx  (server)
  ├─ lista:      resolvePromptRange({ startDate, endDate }, today)
  └─ calendario: calendarWeek.startDate / endDate
        │ props: accountId (uuid | undefined), movementTypeId, startDate, endDate
        ▼
components/movements/ai-prompt-dialog.tsx  ("use client")
        │ al abrir: generateMovementsPrompt(input)
        ▼
lib/services/movements.prompt-actions.ts  ("use server")
  ├─ getCalendarMovements(...)   filas (≤ 1000, truncated)
  ├─ getMovementsTotals(...)     ingresos / egresos (RPC)
  ├─ getDebts()                  → solo las deudas presentes en las filas
  ├─ getAccountById / getMovementTypeById   nombres de los filtros
  └─ buildMovementsPrompt(...)   (lib/movements/ai-prompt.ts, puro) → string
```

Archivos nuevos: `components/ui/textarea.tsx` (shadcn), `lib/movements/ai-prompt.ts`,
`lib/services/movements.prompt-actions.ts`, `components/movements/ai-prompt-dialog.tsx`.
Archivo tocado: `app/protected/movements/page.tsx`.

## Fase 1 — Primitivas

- [x] **1.1** `npx shadcn@latest add textarea` (estilo `new-york`, ver `components.json`). Después
  revisar el archivo generado: ⚠️ `shadcn add` suele traer clases de Tailwind v4 que este proyecto
  no tiene (`outline-hidden`, `origin-(--…)`, `field-sizing-content`) y a veces el import de `cn`
  con otra ruta. Reemplazarlas por equivalentes v3 (`outline-none`, etc.) o quitarlas, e importar
  `cn` de `@/lib/utils`.

## Fase 2 — Lógica y servicio

- [x] **2.1** `lib/movements/ai-prompt.ts` → `resolvePromptRange(params: { startDate?: string;
  endDate?: string }, today: string): { startDate: string; endDate: string }`, pura (sin `new
  Date()` del ambiente; `today` es `YYYY-MM-DD`):
  - ambas fechas ⇒ tal cual;
  - ninguna ⇒ del día 1 al último día del mes de `today`;
  - solo `startDate` ⇒ `{ startDate, endDate: today }`;
  - solo `endDate` ⇒ `{ startDate: <día 1 del mes de endDate>, endDate }`.
  Las fechas se manipulan como strings/aritmética local, nunca con `toISOString()` (regla de fechas
  de `CLAUDE.md`). Ver el porqué de no usar `resolveDateRange` en *Decisiones tomadas*.

- [x] **2.2** `lib/movements/ai-prompt.ts` → `buildMovementsPrompt(input): string`, pura. `input`:
  `{ range: { startDate, endDate }; accountName: string | null; movementTypeName: string | null;
  movements: Movement[]; truncated: boolean; totals: { income: number; expense: number; net:
  number }; debts: DebtStatus[] }` (`accountName`/`movementTypeName` en `null` = sin filtro).
  Produce **exactamente** esta estructura (los `<…>` se reemplazan; las líneas marcadas *si* solo
  van cuando aplica):

  ```markdown
  Sos un asesor de finanzas personales. Analizá mis movimientos de este período y respondé en español.

  ## Qué quiero que analices
  1. Resumen del período: ingresos, egresos y balance, y qué los explica.
  2. En qué se va la plata: los tipos de movimiento con más egresos y su peso sobre el total.
  3. Gastos recurrentes o pequeños gastos frecuentes que sumados pesan.
  4. Deudas: cuánto de los egresos se fue en pagos de deudas y cuánto falta pagar.
  5. Recomendaciones concretas para mejorar mi situación el próximo período.

  ## Cómo leer los datos
  - Los montos están en guaraníes (Gs.), sin decimales; el punto separa los miles.
  - Naturaleza "Crédito" = entra plata a la cuenta; "Débito" = sale plata de la cuenta.
  - "(transferencia entre cuentas propias)" marca un traspaso entre mis propias cuentas: no es ingreso ni gasto.
  - Un movimiento sin esa marca es un ingreso o gasto real aunque su descripción diga "transferencia" (por ejemplo, una transferencia a otra persona).
  - La columna "Deuda" indica que ese movimiento es un pago de esa deuda; el detalle está en "Deudas involucradas".

  ## Filtros
  - Período: <dd/mm/aaaa> al <dd/mm/aaaa>
  - Cuenta: <nombre de la cuenta | Todas las cuentas>
  - Tipo de movimiento: <nombre del tipo | Todos los tipos>
  - Movimientos incluidos: <N>
  - (si truncated) Atención: el período tiene más movimientos de los que se incluyen; solo están los primeros <N>, en orden de fecha. Los totales sí son completos.

  ## Totales del período
  - Ingresos: Gs. <income>
  - Egresos: Gs. <expense>
  - Balance neto: Gs. <net>
  - <ver 2.4: la línea que explica cómo cuentan las transferencias>

  ## Movimientos
  | Fecha | Descripción | Cuenta | Tipo de movimiento | Naturaleza | Monto | Deuda |
  | --- | --- | --- | --- | --- | --- | --- |
  | <formatMovementDate(date)> | <description> | <accounts.name> | <movement_types.name> | <ver 2.6> | <amount es-PY> | <debts.name o "—"> |

  ## Deudas involucradas
  <ver 2.5; la sección entera se omite si ninguna fila tiene deuda>
  ```

  - Una fila por movimiento, en el orden en que llegan (fecha ascendente).
  - Montos con `toLocaleString("es-PY")`; en la tabla **sin** `Gs.`, en los totales y las deudas
    **con** `Gs.`.
  - Las fechas del período con `formatMovementDate` (sobre un `YYYY-MM-DD` devuelve solo fecha).
  - ⚠️ Escapar cada celda de texto (descripción, cuenta, tipo, deuda): `|` ⇒ `\|` y saltos de línea
    (`\r\n`, `\n`) ⇒ un espacio. Si no, una descripción con `|` corta la fila en dos columnas
    falsas.
  - Si `movements` viene vacío, la función no se llama (lo corta 2.3).

- [x] **2.3** `lib/services/movements.prompt-actions.ts`, con `"use server"` en la primera línea
  (molde: `lib/services/movements.import-actions.ts`). Exporta
  `generateMovementsPrompt(input: { accountId?: string; movementTypeId?: string; startDate: string;
  endDate: string })`:
  1. Valida `input` con un esquema Zod local: `accountId` y `movementTypeId` `z.uuid().optional()`,
     fechas `/^\d{4}-\d{2}-\d{2}$/`. Una Server Action es un endpoint público: la RLS protege los
     datos, pero la validación evita queries con basura. Si falla ⇒ `{ ok: false, error: "Filtros
     inválidos" }`.
  2. Llama a `getCalendarMovements({ accountId, movementTypeId, startDate, endDate })`.
  3. Si no hay filas ⇒ `{ ok: true, prompt: null, count: 0, truncated: false }` (sin más queries).
  4. Si hay filas, en paralelo (`Promise.all`): `getMovementsTotals({ accountId, movementTypeId,
     startDate, endDate })`, `getDebts()` (2.5), `accountId ? getAccountById(accountId) : null`,
     `movementTypeId ? getMovementTypeById(movementTypeId) : null`.
  5. Devuelve `{ ok: true, prompt: buildMovementsPrompt(...), count, truncated }`. Errores
     inesperados (throw de los servicios) ⇒ `{ ok: false, error: "No se pudo generar el prompt" }`.
  ⚠️ Nunca recibe ni pasa el centinela `"all"` a los servicios: la página le pasa
  `accountFilter.accountId` (uuid | `undefined`), invariante (1) de "Filtro de cuenta" en
  `CLAUDE.md`. Recibe el rango ya resuelto por la página (4.1); depende de 2.2.

- [x] **2.4** Totales en el prompt *(propuesta del planificador, aceptada)*: los tres de
  `getMovementsTotals`, con el mismo filtro que las filas, y una última línea según
  la restricción 7:
  - con `accountId`: `- Estos totales incluyen las transferencias entre cuentas propias que entraron o salieron de esta cuenta.`
  - sin `accountId`: `- Estos totales no incluyen las transferencias entre cuentas propias.`
  Así coinciden con las tarjetas de la página (en la vista lista **solo si** el usuario eligió
  período; ver restricción 1).

- [x] **2.5** Sección "Deudas involucradas" *(propuesta del planificador, aceptada)*: de
  `getDebts()`, solo las deudas cuyo `id` aparece en `movements[].debts?.id`. Una viñeta por deuda:
  - en cuotas: `- <name> (En cuotas): cuota de Gs. <amount>, <paid_installments>/<total_installments> cuotas pagadas, faltan Gs. <remaining_amount>. <estado>`
  - servicio: `- <name> (Servicio): Gs. <amount> por período<, monto variable si amount_mode = variable>. <estado>`
  - `<estado>`: `Finalizada.` si `finished`; si no, `Próximo vencimiento: <dd/mm/aaaa>.` con
    `next_due_date` (omitir si es `null`).
  Etiquetas de `debtKindOptions`. Si ninguna fila tiene deuda, se omite el encabezado y la sección
  entera. ⚠️ Una fila con `debt_id` cuya deuda no está en `getDebts()` no debería existir (RLS y
  `ON DELETE SET NULL`); si pasa, la fila conserva el nombre de su columna "Deuda" y simplemente no
  hay viñeta.

- [x] **2.6** Columna "Naturaleza": la etiqueta de `typeOptions` ("Crédito"/"Débito"), y si
  `movement.transfer_id !== null`, seguida de ` (transferencia entre cuentas propias)`.
  ⚠️ **La marca sale solo de `transfer_id`.** No mirar la descripción ni el nombre del tipo: el
  usuario registra transferencias a terceros como movimientos normales con "transferencia" en la
  descripción, y esas son gasto real (ver *Decisiones tomadas*).

## Fase 3 — Componente

- [x] **3.1** `components/movements/ai-prompt-dialog.tsx` (`"use client"`), export default
  `MovementsAiPromptDialog`. Props: `{ accountId: string | undefined; movementTypeId: string |
  undefined; startDate: string; endDate: string }`.
  - Disparador: `<Button variant="outline">` con el ícono `Sparkles` de `lucide-react` y el texto
    "Analizar con IA", mismo estilo que "Importar"/"Transferir".
  - `Dialog` con `DialogContent className="sm:max-w-3xl"`, `DialogTitle` "Prompt para analizar tus
    movimientos" y `DialogDescription` "Período: <dd/mm/aaaa> al <dd/mm/aaaa>. Copialo y pegalo en
    tu agente de IA." (fechas con `formatMovementDate`).
  - La generación se dispara en el `onOpenChange(true)` del `Dialog`, no en un `useEffect` (evita
    el `setState` dentro de un efecto que marca el lint de React de Next 16). Cada apertura
    regenera y descarta lo anterior.
  - Estados: cargando ⇒ `<Skeleton className="h-72 w-full" />`; `prompt === null` ⇒ texto "No hay
    movimientos para analizar con estos filtros." y **sin** textarea ni botón "Copiar"; error ⇒ el
    mensaje de error en `text-destructive`; listo ⇒ `Textarea` controlado (estado local `text`),
    editable, `aria-label="Prompt"`, `className="h-72 font-mono text-xs"`, y debajo el botón
    "Copiar" (ícono `Copy`).
  - Si `truncated`: encima del textarea, en `text-sm text-muted-foreground`, "El período tiene más
    de 1000 movimientos: el prompt incluye solo los primeros 1000."
  - Depende de 1.1 y 2.3.

- [x] **3.2** "Copiar" en el mismo componente: `navigator.clipboard.writeText(text)` con el
  contenido **actual** del textarea (incluidas las ediciones). Éxito ⇒ el botón dice "¡Copiado!"
  (ícono `Check`) durante 2 segundos y vuelve a "Copiar". Si `navigator.clipboard` no existe o la
  promesa falla (por ejemplo, la app abierta por `http://<ip>` desde el celular, donde la API no
  está disponible) ⇒ seleccionar todo el texto del textarea (`ref.current.select()`) y mostrar
  "No se pudo copiar automáticamente: el texto quedó seleccionado, copialo a mano." No usar
  `document.execCommand("copy")`.

## Fase 4 — Página

- [x] **4.1** `app/protected/movements/page.tsx`:
  - Calcular `promptRange`: en la vista calendario, `{ startDate: calendarWeek.startDate, endDate:
    calendarWeek.endDate }`; en la lista, `resolvePromptRange({ startDate: rawParams.startDate,
    endDate: rawParams.endDate }, today)` (`today` ya existe en la página:
    `todayInAppTimeZone()`).
  - Renderizar `<MovementsAiPromptDialog accountId={accountFilter.accountId}
    movementTypeId={rawParams.movementTypeId} startDate={promptRange.startDate}
    endDate={promptRange.endDate} />` en la barra del encabezado, después del botón "Transferir" y
    antes de `MovementsViewToggle`.
  - ⚠️ No cambiar `params` ni `totalsFilter`: la tabla y las tarjetas siguen sin default de
    período (restricción 1). El default de mes actual es **solo** del prompt.
  - Depende de 2.1 y 3.1.

## Fase 5 — Cierre

- [x] **5.1** `npm run lint` y `npm run build`. Donde suele romper: la Server Action importada
  desde un Client Component (tiene que estar en su archivo `"use server"`, no en
  `lib/services/movements.ts`), y las clases v4 de `textarea.tsx` (1.1).
- [x] **5.2** `CLAUDE.md`: subsección corta "Prompt para IA (`/protected/movements`)" bajo
  Arquitectura, con: archivos (`lib/movements/ai-prompt.ts`,
  `lib/services/movements.prompt-actions.ts`, `components/movements/ai-prompt-dialog.tsx`), que
  el período por defecto es el mes actual **solo para el prompt** (la lista sigue sin default), que
  en el calendario usa la semana visible, que reutiliza `getCalendarMovements` (tope 1000) y que la
  marca de transferencia sale solo de `transfer_id`. Agregar también al JSDoc de
  `getCalendarMovements` (`lib/services/movements.ts`) que la usa el prompt de IA además del
  calendario.
- [x] **5.3** Notas de cierre al final de este documento — *las escribe el orquestador al terminar
  las pruebas, no el implementador.*

## Criterios de prueba

Tests en `e2e/movements-ai-prompt.spec.ts`. Cada test crea una cuenta bancaria propia con
`uniqueName` (`e2e/helpers/supabase.ts`) y la borra al final (borrar la cuenta borra sus
movimientos por `ON DELETE CASCADE`; las deudas se borran aparte). Los movimientos se pueden
insertar con `qaSupabase()` usando **tipos de movimiento existentes** (⚠️ el usuario de QA no puede
crear `movement_types`; leer dos tipos no protegidos de `movement_types` y usar sus nombres reales
en las aserciones). El prompt se lee del textarea con `getByLabel("Prompt")`. Fechas "de este mes" =
hoy en `America/Asuncion` (`todayInAsuncion` de `e2e/helpers/investments.ts`), "del mes anterior" =
el día 1 del mes anterior.

- **P.1** (2.1, 2.2, 2.6, 3.1, 4.1) — Con la cuenta de prueba y tres movimientos: un crédito
  "Sueldo P1" de hoy (tipo A), un débito "Super P1" de hoy (tipo B) y un débito "Viejo P1" del mes
  anterior. En `/protected/movements?accountId=<cuenta>` (sin período), click en "Analizar con IA"
  ⇒ la descripción del diálogo dice "Período: 01/<mm>/<aaaa> al <último día>/<mm>/<aaaa>" del mes
  actual; el textarea contiene una fila con "Sueldo P1", "Crédito" y el nombre del tipo A, otra
  con "Super P1", "Débito" y el tipo B, "Movimientos incluidos: 2", "Cuenta: <nombre de la
  cuenta>", y **no** contiene "Viejo P1".
- **P.2** (2.1, 4.1) — Mismos datos que P.1, con `startDate`/`endDate` = primer y último día del
  mes anterior en la URL ⇒ el textarea contiene "Viejo P1" y no "Sueldo P1" ni "Super P1"; el
  período del diálogo es el del mes anterior.
- **P.3** (2.1) — Solo `startDate` = primer día del mes anterior ⇒ el período del diálogo termina
  hoy y el textarea contiene los tres movimientos de P.1.
- **P.4** (2.2, 2.3) — Con los datos de P.1 y `movementTypeId=<tipo B>` ⇒ el textarea contiene
  "Super P1", no "Sueldo P1", y "Tipo de movimiento: <nombre del tipo B>".
- **P.5** (2.2, 2.5) — Con una deuda en cuotas creada en `/protected/debts/create` (12 cuotas de
  Gs. 100.000, tipo existente) y un pago de una cuota desde `/protected/debts/<id>/pay` con la
  cuenta de prueba y fecha de hoy ⇒ en el prompt la fila del pago tiene el nombre de la deuda en la
  columna "Deuda", y aparece la sección "Deudas involucradas" con "<nombre> (En cuotas)", "1/12
  cuotas pagadas" y "faltan Gs. 1.100.000". En P.1 (sin pagos de deuda) el prompt **no** contiene
  "Deudas involucradas". El test borra la deuda.
- **P.6** (2.4, 2.6) — Con dos cuentas de prueba y una transferencia de Gs. 50.000 de hoy entre
  ellas (`/protected/transfers/create` o la RPC `create_transfer`), más un débito normal de hoy en
  la cuenta origen con descripción "Transferencia a un amigo P6" ⇒ con `accountId=<origen>`: la
  fila de la transferencia dice "Débito (transferencia entre cuentas propias)", la fila "Transferencia
  a un amigo P6" dice solo "Débito" (sin la marca), y la línea de totales dice "incluyen las
  transferencias entre cuentas propias". Con `accountId=all` y el mismo período: aparecen las dos
  patas (débito y crédito marcados) y la línea dice "no incluyen las transferencias".
- **P.7** (3.2) — Con los datos de P.1, el permiso concedido
  (`context.grantPermissions(["clipboard-read", "clipboard-write"])`), agregar "EDITADO P7" al final
  del textarea y click en "Copiar" ⇒ el botón dice "¡Copiado!" y
  `navigator.clipboard.readText()` es igual al contenido del textarea, incluido "EDITADO P7".
  Cerrar y reabrir el diálogo ⇒ el textarea ya no contiene "EDITADO P7".
- **P.8** (2.3, 3.1) — Con una cuenta de prueba sin movimientos, `?accountId=<cuenta>` ⇒ el diálogo
  muestra "No hay movimientos para analizar con estos filtros." y no hay textarea ni botón
  "Copiar".
- **P.9** (2.2) — Un movimiento de hoy con descripción "Pago | prueba P9" ⇒ el textarea contiene
  `Pago \| prueba P9` y esa fila de la tabla tiene exactamente 7 celdas (8 `|` sin escapar).
- **P.10** (4.1) — Vista calendario: con un débito "Esta semana P10" de hoy y otro "Semana pasada
  P10" de hace 7 días, en `/protected/movements?view=calendar&accountId=<cuenta>` ⇒ el período del
  diálogo es lunes–domingo de la semana actual y el textarea contiene "Esta semana P10" y no
  "Semana pasada P10". Con `&week=<lunes de la semana pasada>` ⇒ al revés.
- **P.11** (3.1) — Viewport mobile (390×844), con los datos de P.1 ⇒ el botón "Analizar con IA" es
  visible en el encabezado, el diálogo entra en pantalla y "Copiar" es clickeable.

**No cubierto por e2e:**

- **Corte en 1000 filas (`truncated`)** — exigiría crear más de 1000 movimientos en la base remota.
  Se verifica leyendo el código: el aviso de 3.1 y la línea de 2.2 dependen de `truncated` de
  `getCalendarMovements`.
- **Estado de error de la Server Action** — no hay forma limpia de forzar un fallo desde el
  navegador. Se verifica leyendo el código.
- **Respaldo de copiado sin `navigator.clipboard`** (3.2) — se verifica a mano abriendo la app por
  `http://<ip-local>:3000` desde el celular.

## Fuera de alcance

- **Enviar el prompt directo a una API de IA** — solo se copia; integrar un modelo (claves,
  costos, streaming) es otra feature.
- **Guardar plantillas de prompt o instrucciones personalizadas** — el textarea editable cubre el
  ajuste puntual de cada vez.
- **Resumen de gastos por tipo ya calculado en el prompt** — necesitaría una RPC nueva:
  `get_expenses_by_movement_type` no respeta el filtro de tipo de movimiento y excluye los tipos
  con `exclude_from_expense_charts`, así que no cuadraría con las filas. Sumar las filas en JS está
  prohibido (`CLAUDE.md`, límite de 1000 filas).
- **Cambiar el default de período de la lista de movimientos al mes actual** — el usuario lo pidió
  solo para el prompt; la tabla y las tarjetas siguen igual (restricción 1).
- **Exportar a CSV** — es el `TODO` de `components/movements/filters.tsx`, otra feature.
- **Detectar "transferencias" por texto** — ver *Decisiones tomadas*: la marca sale solo de
  `transfer_id`.

El usuario revisó los puntos propuestos y no eliminó ninguno.

## Riesgos conocidos

- **El encabezado de `/protected/movements` suma un botón más** (ya tiene Nuevo, Importar,
  Transferir y el toggle de vista). Hace `flex-wrap`, así que en mobile baja de línea; P.11 lo
  cubre. Verificar que los tests e2e existentes que buscan botones del encabezado por nombre
  (`movements-calendar*.spec.ts`) sigan pasando.
- **`getCalendarMovements` pasa a tener dos consumidores.** Si en el futuro alguien la cambia para
  el calendario (por ejemplo, filtrar transferencias o cambiar el tope), el prompt cambia con ella.
  5.2 lo deja escrito en su JSDoc y en `CLAUDE.md`.
- **El prompt sale de la app con datos financieros reales** hacia el agente que el usuario elija.
  Es la intención de la feature; no se agrega aviso.

## Registro de ejecución

**Inicio:** 2026-12-12. Árbol limpio en `main` (`ff621d6`), salvo `.claude/worktrees/` sin versionar
(ajeno a este plan).

### Ronda 1 — implementación

- Implementador lanzado con los puntos 1.1 a 5.2.
- Reporte: 1.1 a 5.2 hechos, lint y build OK según el implementador. Desvíos declarados: en
  `textarea.tsx` se corrigió el import de `cn` y se quitó `field-sizing-content`; la línea de
  totales de 2.4 se decide por `accountName === null` (la función no recibe `accountId`).
- **I-1** (bug, la encontró el orquestador al revisar el diff): `shadcn add textarea` dejó la
  dependencia npm `cn` (`^0.5.2`) en `package.json` y `package-lock.json`. Nadie la usa y el reporte
  no la declaró. → al implementador.
  **Resuelta** (1 ronda): `npm uninstall cn`; `package.json` y `package-lock.json` sin diferencias,
  lint y build OK.

### Ronda 2 — pruebas

- Tester lanzado con P.1 a P.11 y la suite completa.
- Reporte: P.1 a P.11 pasan, más una prueba extra de filtros desde la UI. Suite completa: 94 pasan,
  0 fallan. Sin datos sobrantes en Supabase.
- **I-2** (test, la levantó el orquestador a partir de una observación del tester): P.11 falló una
  vez con 446 px contra un viewport de 390 y después pasó. El test mide el diálogo sin esperar a que
  termine la animación de apertura. → al tester: confirmar la causa midiendo y estabilizar el test.
  Causa confirmada con mediciones cuadro a cuadro: los 446 px eran `x + width` (96 + 350) a mitad de
  la animación, porque `zoom-in-95` pisa el `transform` que centra el diálogo. Asentado mide 358×486
  en (16, 179), entra en 390×844 y no tiene scroll horizontal. La app está bien; P.11 ahora espera
  `getAnimations()` antes de medir, con las mismas aserciones. `--repeat-each=10`: 10 de 10.
  **Resuelta** (1 ronda).
- **I-3** (test): en la suite completa posterior a I-2 (93 pasan, 1 falla), el test de filtros desde
  la UI superó el timeout de 30 s; hace unos 8 cambios de filtro contra la base remota y ya tardaba
  28 s. El tester le puso `test.setTimeout(120_000)` solo a ese test; el spec del plan pasa entero
  (12 tests más el setup). El orquestador vuelve a correr la suite completa con la versión final.
  **Resuelta** (1 ronda): suite completa con los tests en su versión final, 94 pasan, 0 fallan; lint
  OK.

## Notas de cierre

**Hecho:** todos los puntos, 1.1 a 5.3. No quedó nada sin hacer.

**Desvíos del plan:**

- `components/ui/textarea.tsx` (1.1): `shadcn add` trajo el import de `cn` desde el paquete `"cn"` y
  la clase `field-sizing-content`; se corrigió lo primero y se quitó lo segundo.
- Línea de totales (2.4): la variante "incluyen / no incluyen las transferencias" se decide por
  `accountName === null`, porque `buildMovementsPrompt` no recibe `accountId` (así lo define 2.2).
  Solo diferiría con un `accountId` inexistente en la URL, y ese caso no tiene movimientos, así que
  no llega a generar prompt.

**Incidencias:** tres, resueltas en una ronda cada una; ninguna fue un error de la funcionalidad.

- I-1: `shadcn add` instaló el paquete npm `cn`, sin uso. Desinstalado. ⚠️ Puede repetirse con
  cualquier `shadcn add`: revisar `git diff package.json` además del archivo generado.
- I-2: P.11 medía el diálogo a mitad de la animación de apertura.
- I-3: el test de filtros desde la UI superaba el timeout de 30 s.

**Tests:** `e2e/movements-ai-prompt.spec.ts`, 12 tests (P.1 a P.11 y uno que cambia los filtros desde
la UI). Para otros tests: `getByLabel("Prompt")` necesita `exact: true`, porque sin eso también
coincide con el título del diálogo.

**No verificado en ejecución** (solo se leyó el código):

- El corte en 1000 filas: nunca se ejecutó con más de 1000 movimientos.
- Los estados de error de la Server Action ("Filtros inválidos", "No se pudo generar el prompt").
- El respaldo de copiado sin `navigator.clipboard`: falta la prueba manual desde el celular por
  `http://<ip-local>:3000`.

**Observación, fuera de alcance:** la animación de apertura de `DialogContent`
(`components/ui/dialog.tsx`) hace que el diálogo entre corrido desde abajo a la derecha, porque
`zoom-in-95` pisa el `transform` que lo centra. Es anterior a este plan y no se tocó.
