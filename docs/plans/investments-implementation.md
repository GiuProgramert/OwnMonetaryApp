# Plan: inversiones (CDA y fondos mutuos)

**Fecha:** 2026-12-07
**Estado:** completo — implementado y verificado (82/82 e2e), 2026-12-08

## Objetivo

Separar las inversiones de las cuentas bancarias y facilitar el registro de lo que rinden. Un
**CDA** (certificado de depósito de ahorro) guarda su capital, tasa, plazo y frecuencia de pago; la
app calcula el calendario de cobros de intereses, avisa cuándo toca el próximo y lo registra con el
monto estimado ya cargado, como ingreso en la caja de ahorro donde se cobra. Un **fondo mutuo** se
lleva por **cuotapartes**: cada aporte y retiro guarda el valor cuota del día, y para actualizar lo
que vale el fondo alcanza con ingresar el valor cuota actual — la app calcula cuotapartes × valor
cuota y registra la ganancia o pérdida. Las cuentas que hoy se usan como inversión se convierten
sin perder su historial.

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

- **El trigger de saldo** `update_account_balance` (`supabase/schemas/public/functions/`): una
  inversión es una cuenta, así que su saldo lo mantiene el mismo trigger. No se escribe
  `current_balance` desde la app ni desde las RPC nuevas.
- **Las transferencias** (`create_transfer` / `update_transfer` / `delete_transfer`,
  `lib/services/transfers.client.ts`, `components/transfers/`): aportar a un fondo, retirar de un
  fondo, poner el capital de un CDA nuevo y cobrar el capital al vencer son transferencias entre
  cuentas propias. `create_fund_operation` (1.7.1) y `create_investment` (1.5) llaman a
  `public.create_transfer` por dentro.
- **El módulo `debts`** — el molde completo: RPC de estado que calcula al leer
  (`get_debts_status`), RPC que inserta el movimiento vinculado (`create_debt_payment`), formulario
  de pago con monto precargado (`components/debts/`, `app/protected/debts/[id]/pay`), página de
  detalle `[id]`, card de vencimientos del dashboard (`components/dashboard/upcoming-debts-card.tsx`)
  y `?returnTo=` (`withReturnTo` / `resolveReturnTo` en `lib/return-to.ts`).
- **El tipo fijo `Transferencia`** (`transferMovementTypeId` en `lib/constants.ts`, sembrado en
  `supabase/migrations/20260926131109_restrict_movement_types_writes.sql`): el molde para sembrar
  un tipo de movimiento por migración y protegerlo en `components/movement-types/table.tsx` y en
  `app/protected/movement-types/{edit,delete}/[id]/page.tsx`.
- **`updateMovementDate`** (`lib/services/movements.client.ts`): el molde de "una mutación que
  escribe una sola columna de `movements`"; `updateFundUnitValue` (2.4) lo copia.
- **Componentes:** `FormContainer`, `RecordCard`, `TableSkeleton`, `AmountInput`
  (`components/amount-input.tsx`, acepta `disabled`), `AccountSelect` (`components/account-select.tsx`),
  `DatePicker` / `DateTimePicker`, y los primitivos `Select` (exporta `SelectGroup` y
  `SelectLabel`), `Input`, `Badge`, `Card`, `Table` de `components/ui/`. **No hace falta agregar
  ningún primitivo de shadcn.**
- **Helpers:** `formatCurrency` (`lib/dashboard/format.ts`), `todayInAppTimeZone`
  (`lib/dashboard/date-range.ts`), `nowForInput` / `formatMovementDate` (`lib/movements/datetime.ts`),
  `toDateString` / `parseDateString` (`lib/dates.ts`), `formatDueDate` / `dueLabel` / `dueTone`
  (`lib/debts/due.ts`), `revalidateMyDataAndRedirect` (`lib/services/revalidate.ts`).
- **`docs/supabase.md`** — `migration new` → editar a mano → `db:push --dry-run` → `db:push` →
  `db:pull` → `db:types` es el único camino para cambiar el esquema en esta máquina (no hay Docker).

### Restricciones que condicionan el diseño

1. **Lo que se calcula no se guarda.** Cuotapartes, rendimiento acumulado, cobros registrados y
   próximo cobro se calculan al leer en `get_investments_status` (1.8). Mismo motivo que
   `current_balance`, presupuestos y deudas en `docs/database.md`: un valor guardado queda
   descuadrado para siempre cuando alguien edita o borra un movimiento desde `/protected/movements`.
2. **`movements` no tiene `user_id`.** Una FK `movements.investment_account_id` no valida que la
   inversión sea del mismo usuario (las FK no pasan por RLS). Por eso los rendimientos se crean
   solo por RPC (1.6, 1.7), que validan pertenencia y tipo de cuenta.
3. **`movements.amount` tiene `CHECK (amount > 0)`.** Un ajuste de valor con diferencia 0 no se
   puede insertar: `register_fund_valuation` lo rechaza con error (ver Decisiones, "dónde se guarda
   el valor cuota").
4. **`movementSchema` no tiene `debt_id`, y `updateMovement` hace `.update(parsed.data)`.** Lo
   mismo vale para las columnas nuevas `investment_account_id` y `fund_unit_value`: si alguien las
   agrega al schema con default `null`, editar el movimiento desde `/protected/movements` las borra
   en silencio. **No se agregan a `movementSchema`.**
5. **`update_transfer` solo escribe `account_id`, `amount`, `date` y `description`** (verificado el
   2026-12-07). Editar o mover en el calendario una transferencia que es aporte a un fondo
   **conserva** su `fund_unit_value`. Si un cambio futuro reescribe la fila entera, el valor cuota
   se perdería.
6. **Toda agregación sobre `movements` excluye `transfer_id is not null` (`CLAUDE.md`) — salvo la
   suma de cuotapartes de un fondo.** Los aportes y retiros *son* transferencias; excluirlas daría
   siempre 0 cuotapartes. Es una excepción deliberada y va documentada (5.2). El rendimiento
   acumulado sí se suma sobre movimientos que nunca son transferencias (CHECK de 1.3).
7. **El usuario de QA no puede crear ni editar `movement_types`** (política de dueño por UUID
   literal). El tipo "Rendimientos de inversiones" lo siembra la migración (corre como `postgres`) y
   las RPC lo usan fijo, así que el QA puede probar todo sin crear tipos.
8. **`movement_types.name` es `UNIQUE`.** Si ya existe un tipo llamado exactamente "Rendimientos de
   inversiones", el `INSERT` de la migración falla. Ver 1.4.
9. **"Hoy" en el servidor sale de `todayInAppTimeZone()`** (`America/Asuncion`), no de
   `new Date()` ni de `current_date` en SQL (la sesión de PostgREST corre en UTC). Los estados que
   dependen de hoy (Vencido, Cobro pendiente) se calculan en TS (2.3).
10. **Borrar una cuenta borra sus movimientos (`ON DELETE CASCADE`)**, incluida una pata de cada
    transferencia en la que participó; la otra pata queda desapareada (ya documentado en
    `docs/database.md`, Transferencias). Aplica igual a una inversión: no se cambia en este plan.
11. **`getAccounts()` lo usan 10 lugares** (dashboard, movimientos, transferencias, deudas,
    importación). Agregar `kind` al select no rompe ninguno; filtrar dentro de `getAccounts()` sí
    rompería las transferencias a inversiones. El filtrado por tipo se hace en cada consumidor.

## Decisiones tomadas

- **Una inversión es una cuenta con `accounts.kind` (`bank` | `cda` | `mutual_fund`), más una tabla
  `cda_terms` 1:1 con los datos del CDA.** Reusa el saldo por trigger, las transferencias y el
  patrimonio que ya funcionan, y convertir una cuenta que hoy se usa como inversión no pierde el
  historial. Se descartó una entidad `investments` separada de `accounts`: habría que rehacer saldo
  y patrimonio, inventar un flujo de aportes y migrar los datos a mano. **Contrapartida:** cada
  pantalla que lista cuentas tiene que decidir si muestra inversiones (restricción 11).
- **Fondos mutuos por cuotapartes, con el valor cuota guardado en el movimiento.** Cada aporte o
  retiro (la pata del fondo de la transferencia) guarda `movements.fund_unit_value`, el valor cuota
  de ese día; las cuotapartes = Σ ±monto ÷ valor cuota, calculadas al leer. Es como el usuario lleva
  sus fondos: anota el valor cuota al que invirtió y la ganancia sale del valor cuota actual.
  Se descartaron "cargar el valor total del extracto" (no dice cuántas cuotapartes hay ni cuánto se
  ganó sobre lo invertido) y "registrar solo al rescatar" (el saldo queda desactualizado).
  **Contrapartida:** monto ÷ valor cuota puede diferir en decimales de las cuotapartes que informa
  el banco; ver *Riesgos*.
- **Dónde se guarda el valor cuota actual: en el último movimiento de ajuste del fondo, no en
  `accounts`.** Cada "Actualizar valor" inserta un movimiento con `fund_unit_value` = el valor cuota
  ingresado, así que el último valor cuota y su fecha son el movimiento más reciente del fondo con
  valor cuota, y el historial de valuaciones es la lista de esos movimientos. Una columna
  `accounts.current_unit_value` sería un dato derivado que se desincroniza si se borra el
  movimiento de ajuste (restricción 1). **Contrapartida:** si el valor cuota nuevo da exactamente el
  mismo valor en guaraníes que el saldo, no hay movimiento que insertar (restricción 3) y la fecha
  de última actualización no avanza.
- **La ganancia del fondo llega al saldo con un movimiento de ajuste** (credit si sube, debit si
  baja) en la cuenta del fondo, por la diferencia entre cuotapartes × valor cuota y el saldo
  actual. El saldo del fondo es siempre su valor de mercado: patrimonio, torta del dashboard y
  transferencias funcionan sin cambios. El ajuste apunta a un valor absoluto, no suma un delta, así
  que **se corrige solo**: si se arregla el valor cuota de un aporte viejo, la próxima actualización
  compensa. Se descartó calcular el valor al leer sin movimientos: obligaba a reemplazar
  `current_balance` en `NetWorthCard`, `getAccountsBalanceDistribution` y todo consumidor.
- **Los rendimientos cuentan como Ingresos en el dashboard** (totales, flujo mensual), tanto los
  intereses del CDA como los ajustes del fondo. Es como el usuario los piensa ("sus ingresos") y
  cuadra con los saldos, que es lo que `docs/database.md` exige de `get_movements_totals` y
  `get_monthly_flow`. **No se toca ninguna RPC existente.** **Contrapartida:** un mes en que el
  fondo baja suma ese ajuste a Egresos. "Gastos por tipo" y "Gastos diarios" no lo muestran porque
  el tipo nace con `exclude_from_expense_charts = true`.
- **Un único tipo de movimiento fijo, "Rendimientos de inversiones"**, para intereses de CDA y
  ajustes de fondos, sembrado por migración con UUID fijo (`investmentReturnMovementTypeId`). El
  CDA no necesita un campo de tipo, y el QA puede probar (restricción 7). A diferencia de
  `Transferencia`, **sí se ofrece en los selects de tipo**: es una categoría válida y le sirve al
  usuario para recategorizar intereses viejos cargados a mano. Solo se protege de editar y borrar.
- **CDA: calendario de cobros con estado.** Cobro `k` (k ≥ 1) vence en `start_date + k × período`
  mientras no pase `maturity_date`; está cubierto si `k ≤ cobros registrados` (movimientos con
  `investment_account_id` = el CDA). Misma lógica que `next_due_date` de deudas. Con frecuencia "al
  vencimiento" hay un solo cobro, en `maturity_date`. **Contrapartida:** un cobro registrado
  equivale a un período; cobrar dos períodos juntos se registra como dos cobros.
- **El interés se cobra en una cuenta bancaria, no en el CDA.** El saldo del CDA es el capital y no
  se mueve hasta el vencimiento. `payout_account_id` (cuenta de cobro por defecto) solo admite
  cuentas `kind = 'bank'`.
- **El monto del interés es un estimado editable**: capital × tasa anual / 100 × meses del período
  / 12, redondeado a guaraníes. Los bancos calculan por días y pueden retener IRP; el usuario
  corrige el monto al cobrar.
- **Un CDA nuevo pide la cuenta de origen del capital** y `create_investment` crea la transferencia
  de esa cuenta al CDA. Sin eso el CDA nacería con saldo 0 y el patrimonio no cuadraría. Al
  convertir una cuenta existente no se crea transferencia: el saldo ya está.
- **Aportes y retiros del fondo con formularios propios en Inversiones** (`create_fund_operation`),
  no agregando un campo al formulario de transferencias. No cambia la firma de
  `create_transfer`/`update_transfer`, que usan también la edición de transferencias y el
  calendario. Una transferencia común a un fondo aparece en su detalle como "Falta valor cuota" y
  se completa ahí (3.5.2).
- **"Actualizar valor" se bloquea si algún aporte o retiro no tiene valor cuota**: las cuotapartes
  estarían mal y el ajuste también.
- **Al vencer un CDA, el capital vuelve con una transferencia común**, prellenada desde el botón
  "Registrar vencimiento" (3.10). El CDA queda "Finalizado" cuando su saldo es 0.
- **`/protected/accounts` muestra solo cuentas bancarias**; las inversiones viven en
  `/protected/investments`. Los selects de cuentas (movimientos, transferencias, filtros) siguen
  mostrando todo, agrupado (3.7).
- **Una inversión nunca es cuenta principal.** `create_investment` deja `is_primary = false`, también
  al convertir.
- **El usuario revisó los puntos propuestos y no eliminó ninguno**, incluidas las ideas del agente
  (3.7, 3.8, 3.9, 4.4).

## Arquitectura

```
accounts                              cda_terms (solo kind = 'cda')
┌─────────────────────────────┐ 1   1 ┌─────────────────────────────────┐
│ kind: bank|cda|mutual_fund  │◄──────│ account_id (PK, ON DELETE CASCADE)
│ current_balance (trigger)   │       │ principal, annual_rate          │
└─────────────────────────────┘       │ start_date, maturity_date       │
        ▲            ▲                │ interest_frequency              │
        │ account_id │                │ payout_account_id → accounts    │
        │            │ investment_    └─────────────────────────────────┘
        │            │ account_id
┌───────┴────────────┴───────────────────────────────────────────────┐
│ movements                                                          │
│  CDA, cobro de interés:  account_id = caja de ahorro (credit)      │
│                          investment_account_id = el CDA            │
│  Fondo, aporte/retiro:   pata del fondo de una transferencia       │
│                          fund_unit_value = valor cuota del día     │
│  Fondo, ajuste de valor: account_id = el fondo (credit|debit)      │
│                          investment_account_id = el fondo          │
│                          fund_unit_value = valor cuota ingresado   │
│  Los tres con movement_type_id = "Rendimientos de inversiones",    │
│  salvo los aportes/retiros, que son "Transferencia".               │
└────────────────────────────────────────────────────────────────────┘

cuotapartes del fondo  = Σ (±amount / fund_unit_value)  sobre movimientos del fondo
                         con investment_account_id IS NULL (aportes y retiros, incluye transferencias)
rendimiento acumulado  = Σ (±amount) sobre movimientos con investment_account_id = la inversión
```

Archivos nuevos:

```
supabase/migrations/<ts>_add_investments.sql
supabase/schemas/public/tables/cda_terms.sql
supabase/schemas/public/functions/{create_investment,update_investment,create_cda_interest_payment,
  register_fund_valuation,create_fund_operation,get_investments_status}.sql
lib/schemas/investments.ts
lib/investments/{kind,cda,fund}.ts
lib/services/investments.ts, investments.client.ts
components/investments/{form-fields,create-form,edit-form,table,interest-payment-form,
  valuation-form,fund-operation-form,fund-operations-list,returns-list}.tsx
components/dashboard/upcoming-interest-card.tsx
app/protected/investments/{page,create/page,edit/[id]/page,[id]/page,[id]/interest/page,
  [id]/valuation/page,[id]/operation/page}.tsx
```

## Fase 1 — Base de datos

Todo va en **una** migración `supabase/migrations/<ts>_add_investments.sql` (`npx supabase
migration new add_investments`), y cada objeto también en su archivo de `supabase/schemas/public/`
como el resto. Todas las RPC son `security invoker`, `set search_path = ''`, con
`raise exception` en español, siguiendo `create_debt_payment.sql` y `create_transfer.sql`, y con su
`GRANT EXECUTE` como las existentes.

- [x] **1.1** `accounts.kind text not null default 'bank'` con
  `CONSTRAINT accounts_kind_check CHECK (kind in ('bank','cda','mutual_fund'))`. Las filas existentes
  quedan en `bank`. Actualizar `supabase/schemas/public/tables/accounts.sql` y agregar
  `COMMENT ON COLUMN` explicando los tres valores.
- [x] **1.2** Tabla `cda_terms` (`supabase/schemas/public/tables/cda_terms.sql`):
  `account_id uuid primary key references accounts(id) on delete cascade`,
  `user_id uuid not null default auth.uid() references auth.users(id)`, `institution text` (nullable),
  `principal numeric(15,2) not null check (principal > 0)`,
  `annual_rate numeric(7,4) not null check (annual_rate > 0 and annual_rate <= 100)`,
  `start_date date not null`, `maturity_date date not null`,
  `interest_frequency text not null check (interest_frequency in ('monthly','quarterly','semiannual','annual','at_maturity'))`,
  `payout_account_id uuid references accounts(id) on delete set null`, `created_at`, `updated_at`
  con `trigger_cda_terms_updated_at` (`update_updated_at`), y
  `CHECK (maturity_date > start_date)`. RLS habilitada con cuatro políticas (select, insert con
  `with check`, update, delete) `TO authenticated` usando `user_id = (select auth.uid())`, como
  `debts.sql`.
- [x] **1.3** `movements.investment_account_id uuid references accounts(id) on delete set null`,
  con índice `idx_movements_investment_account`, y
  `CONSTRAINT movements_investment_exclusive_check CHECK (investment_account_id is null or (transfer_id is null and debt_id is null))`:
  un rendimiento no puede ser también transferencia ni pago de deuda. `ON DELETE SET NULL`: borrar
  un CDA no borra los intereses que ya entraron a la caja de ahorro.
- [x] **1.3.1** `movements.fund_unit_value numeric(20,6)`, nullable, con
  `CONSTRAINT movements_fund_unit_value_check CHECK (fund_unit_value is null or fund_unit_value > 0)`.
  `COMMENT ON COLUMN`: "Valor cuota del fondo mutuo en este aporte, retiro o ajuste. Las
  cuotapartes se calculan, no se guardan."
- [x] **1.4** Sembrar el tipo de movimiento con UUID fijo:
  `insert into public.movement_types (id, name, color, exclude_from_expense_charts) values ('b3c1d2e4-5f60-4a71-8b92-c3d4e5f60718', 'Rendimientos de inversiones', '#10B981', true);`
  y agregar en `lib/constants.ts`
  `export const investmentReturnMovementTypeId = "b3c1d2e4-5f60-4a71-8b92-c3d4e5f60718";` con un
  comentario "contrato con create_cda_interest_payment y register_fund_valuation".
  ⚠️ Antes de aplicar, verificar con `db:push --dry-run` / una consulta que no exista ya un tipo
  con ese nombre (restricción 8). Si existe, **parar y reportar**: no renombrar ni reutilizar el
  existente por iniciativa propia.
- [x] **1.5** RPC `create_investment(p_account_id uuid, p_name text, p_color text, p_kind text, p_institution text, p_principal numeric, p_annual_rate numeric, p_start_date date, p_maturity_date date, p_interest_frequency text, p_payout_account_id uuid, p_funding_account_id uuid) returns uuid`:
  - `p_kind` tiene que ser `cda` o `mutual_fund`.
  - **`p_account_id` no nulo = convertir**: la cuenta tiene que ser del usuario y `kind = 'bank'`;
    se hace `update accounts set kind = p_kind, is_primary = false` (nombre y color también se
    actualizan con `p_name`/`p_color`). `p_funding_account_id` se ignora.
  - **`p_account_id` nulo = nueva**: `insert into accounts (name, color, kind, is_primary)` con
    `is_primary = false`.
  - Si `p_kind = 'cda'`: `payout_account_id` obligatorio, del usuario y `kind = 'bank'`; insertar
    `cda_terms`. Si es nueva, `p_funding_account_id` obligatorio, del usuario, `kind = 'bank'`, y se
    llama a `public.create_transfer(p_funding_account_id, <nueva>, p_principal, p_start_date::timestamp, 'Capital CDA ' || p_name)`.
  - Si `p_kind = 'mutual_fund'`: los parámetros del CDA se ignoran; no se crea nada más.
  - Devuelve el id de la cuenta.
- [x] **1.5.1** RPC `update_investment(p_account_id uuid, p_name text, p_color text, p_institution text, p_principal numeric, p_annual_rate numeric, p_start_date date, p_maturity_date date, p_interest_frequency text, p_payout_account_id uuid) returns void`:
  actualiza `name`/`color` de la cuenta (tiene que ser del usuario y `kind <> 'bank'`) y, si es
  CDA, actualiza `cda_terms` con las mismas validaciones de 1.5. **No cambia `kind`** ni crea
  transferencias.
- [x] **1.6** RPC `create_cda_interest_payment(p_cda_account_id uuid, p_account_id uuid, p_amount numeric, p_date timestamp, p_description text) returns uuid`:
  valida que `p_cda_account_id` sea del usuario con `kind = 'cda'`, que `p_account_id` sea del
  usuario con `kind = 'bank'` y `p_amount > 0`; inserta en `movements` un `credit` en
  `p_account_id` con `movement_type_id = 'b3c1d2e4-…'` (literal, como `create_transfer`),
  `investment_account_id = p_cda_account_id`. Devuelve el id del movimiento.
- [x] **1.7** RPC `register_fund_valuation(p_account_id uuid, p_unit_value numeric, p_date timestamp) returns uuid`:
  1. La cuenta tiene que ser del usuario con `kind = 'mutual_fund'`; `p_unit_value > 0`.
  2. Sobre los movimientos de la cuenta con `investment_account_id is null` (aportes y retiros,
     **incluidas transferencias**, restricción 6): si alguno tiene `fund_unit_value is null` →
     `raise exception 'Hay aportes o retiros sin valor cuota'`.
  3. ⚠️ Si `p_date` es anterior a la fecha más reciente de esos movimientos →
     `raise exception 'La fecha no puede ser anterior al último aporte o retiro'`: las cuotapartes
     que se usan son las actuales.
  4. `v_units = Σ (case type when 'credit' then amount else -amount end / fund_unit_value)`;
     `v_target = round(v_units * p_unit_value, 0)`; `v_diff = v_target - current_balance`.
  5. Si `v_diff = 0` → `raise exception 'El valor del fondo no cambió'`.
  6. Inserta un movimiento en la cuenta del fondo: `type = credit` si `v_diff > 0`, `debit` si no;
     `amount = abs(v_diff)`; tipo `b3c1d2e4-…`; `investment_account_id = p_account_id`;
     `fund_unit_value = p_unit_value`; `description = 'Actualización de valor cuota'`. Devuelve su id.
- [x] **1.7.1** RPC `create_fund_operation(p_fund_account_id uuid, p_bank_account_id uuid, p_direction text, p_amount numeric, p_unit_value numeric, p_date timestamp, p_description text) returns uuid`:
  valida que el fondo sea del usuario con `kind = 'mutual_fund'`, la otra cuenta con
  `kind = 'bank'`, `p_direction in ('in','out')`, `p_unit_value > 0`. Con `out`, si
  `p_amount / p_unit_value` supera las cuotapartes actuales (mismo cálculo de 1.7, ignorando
  movimientos sin valor cuota) → `raise exception 'El retiro supera las cuotapartes del fondo'`.
  Llama a `public.create_transfer` (`in`: banco → fondo; `out`: fondo → banco) y después
  `update movements set fund_unit_value = p_unit_value where transfer_id = v_transfer_id and account_id = p_fund_account_id`.
  Devuelve el `transfer_id`.
- [x] **1.8** RPC `get_investments_status(p_account_id uuid default null)`, `stable`, una fila por
  cuenta del usuario con `kind <> 'bank'` (todas, o solo `p_account_id`), ordenada por `name`:
  - de `accounts`: `account_id`, `name`, `color`, `kind`, `current_balance`;
  - de `cda_terms` (`left join`, `null` en fondos): `institution`, `principal`, `annual_rate`,
    `start_date`, `maturity_date`, `interest_frequency`, `payout_account_id`, y
    `payout_account_name` (join a `accounts`);
  - `returns_total bigint`: Σ ±amount de `movements` con `investment_account_id = account_id`;
  - `interest_payments_count integer`: cantidad de esos movimientos (solo tiene sentido en CDA);
  - `next_interest_date date` (solo CDA): con `p` = 1/3/6/12 meses según la frecuencia,
    `start_date + (interest_payments_count + 1) * p meses`, o `null` si pasa `maturity_date`; con
    `at_maturity`, `maturity_date` si `interest_payments_count = 0`, si no `null`.
    ⚠️ **Siempre desde `start_date`, nunca encadenando** desde el cobro anterior: 31/01 + 1 mes da
    28/02 en Postgres y encadenar dejaría el día en 28 para siempre (mismo problema que
    `next_due_date` en `docs/database.md`, Deudas);
  - solo fondos (`null` en CDA): `fund_units numeric` (cálculo de 1.7, solo movimientos con valor
    cuota), `fund_net_invested bigint` (Σ ±amount de aportes y retiros),
    `fund_missing_unit_values integer`, `fund_last_unit_value numeric` y
    `fund_last_unit_value_date timestamp` (el movimiento del fondo más reciente con
    `fund_unit_value`, sea aporte, retiro o ajuste, por `date desc, created_at desc`).
  Montos en `::bigint` como las RPC del dashboard. Verificar en los tipos generados (1.9) cómo llegan
  los `numeric` (`fund_units`, `fund_last_unit_value`, `annual_rate`).
- [x] **1.9** Aplicar y regenerar: `db:push --dry-run` → `db:push` → `db:pull` → `db:types`
  (`docs/supabase.md`). Confirmar que `lib/supabase/database.types.ts` trae `kind`, `cda_terms`, las
  dos columnas de `movements` y las seis RPC.

## Fase 2 — Schemas y servicios

- [x] **2.1** `lib/schemas/accounts.ts`: `export type AccountKind = "bank" | "cda" | "mutual_fund";`
  y `kind: AccountKind` en el tipo `Account`. **No** se agrega a `accountSchema`: el tipo no se edita
  desde el formulario de cuentas, y `createAccount` sigue insertando sin `kind` (default `bank`).
  Agregar `kind` al `.select(...)` de `getAccounts` y `getAccountById` (`lib/services/accounts.ts`).
- [x] **2.2** `lib/schemas/investments.ts`:
  - `investmentSchema`: `z.discriminatedUnion("kind", [...])` con `name` y `color` (mismas reglas
    que `accountSchema`) en ambas ramas.
  - Rama `cda`: `institution` (string opcional, máx. 100), `principal` (número > 0, "El capital debe
    ser mayor a cero"), `annual_rate` (> 0 y ≤ 100, "La tasa debe estar entre 0 y 100"),
    `start_date` / `maturity_date` (`YYYY-MM-DD`), `interest_frequency` (enum),
    `payout_account_id` (uuid, "Elegí la cuenta de cobro"), `funding_account_id` (uuid opcional),
    con `refine` "El vencimiento debe ser posterior al inicio" sobre `maturity_date`.
  - Rama `mutual_fund`: solo `name`, `color`.
  - `cdaInterestPaymentSchema` (`account_id`, `amount` > 0, `date` `YYYY-MM-DDTHH:mm`,
    `description`), `fundValuationSchema` (`unit_value` > 0, `date`), `fundOperationSchema`
    (`direction`, `bank_account_id`, `amount` > 0, `unit_value` > 0, `date`, `description`).
  - Tipos TS a mano para lo que devuelve `get_investments_status` (`Investment`) y para los
    movimientos del detalle (`InvestmentMovement`), como pide `CLAUDE.md`.
  - ⚠️ `funding_account_id` es obligatorio solo al crear un CDA **nuevo**; esa regla la impone el
    formulario de alta (3.2) y la RPC (1.5), no el schema, que también se usa al convertir y editar.
- [x] **2.3** `lib/investments/cda.ts`, puro (sin React ni Supabase):
  `frequencyMonths(frequency)` (1/3/6/12, o la cantidad de meses entre inicio y vencimiento para
  `at_maturity`), `estimateInterest(terms)` = `Math.round(principal * annual_rate / 100 * months / 12)`,
  `cdaStatus(investment, today)` → `"closed"` (saldo ≤ 0, "Finalizado"), `"matured"`
  (`maturity_date <= today`, "Vencido"), `"active"`; e `isInterestDue(investment, today)`
  (`next_interest_date <= today`, para el badge "Cobro pendiente"). `today` siempre llega por
  parámetro desde `todayInAppTimeZone()` (restricción 9).
- [x] **2.3.1** `lib/investments/fund.ts`, puro: `unitsFor(amount, unitValue)`,
  `valueFor(units, unitValue)` (redondeado a entero, igual que 1.7) y `formatUnits(units)`
  (`toLocaleString("es-PY", { maximumFractionDigits: 2 })`). Los usan los formularios para el cálculo
  en vivo; el valor que se guarda lo calcula la RPC.
- [x] **2.3.2** `lib/investments/kind.ts`: `investmentKindLabel` (`cda` → "CDA", `mutual_fund` →
  "Fondo mutuo"), `frequencyLabel` (Mensual, Trimestral, Semestral, Anual, Al vencimiento) e
  `isInvestmentAccount(account)`.
- [x] **2.4** `lib/services/investments.ts` (servidor): `getInvestments()` y `getInvestmentById(id)`
  (RPC 1.8; `null` si no devuelve fila), e `getInvestmentMovements(id)`: dos lecturas con una
  proyección propia (`id, date, description, amount, type, transfer_id, fund_unit_value, account_id, accounts!inner(name,color)`),
  **no** `MOVEMENT_COLUMNS`: (a) rendimientos, `investment_account_id = id`; (b) solo si es fondo,
  aportes y retiros, `account_id = id` e `investment_account_id is null`. Ambas por
  `date desc, created_at desc`.
  `lib/services/investments.client.ts` (cliente, `safeParse` antes de llamar): `createInvestment`,
  `updateInvestment`, `createCdaInterestPayment`, `registerFundValuation`, `createFundOperation`
  (RPC de fase 1) y `updateFundUnitValue(movementId, value)`, que hace
  `.update({ fund_unit_value: value })` y **nada más**, como `updateMovementDate`.
- [x] **2.5** `lib/services/movement-types.ts` no cambia: el tipo nuevo se ofrece en los selects
  (ver Decisiones). Si el implementador ve que `getMovementTypes` lo excluye, parar y reportar.

## Fase 3 — Componentes

- [x] **3.1** `components/investments/form-fields.tsx` (dentro de `FormProvider`, como
  `components/transfers/transfer-form-fields.tsx`): Nombre, Color (`<input type="color">`), Tipo
  (`Select` CDA / Fondo mutuo; deshabilitado al editar) y, solo con CDA: Entidad, Capital
  (`AmountInput`), Tasa anual % (`Input type="number" step="0.01"`), Inicio y Vencimiento
  (`DatePicker`), Frecuencia de pago (`Select`) y Cuenta de cobro (`AccountSelect` con solo cuentas
  `kind = 'bank'`). Prop `showFundingAccount`: agrega "Cuenta de origen del capital" (`AccountSelect`
  de cuentas bancarias).
- [x] **3.2** `components/investments/create-form.tsx` y `edit-form.tsx`. El alta acepta
  `fromAccount?: Account` (conversión): precarga nombre y color, y capital = `current_balance`; sin
  `fromAccount` y con CDA muestra la cuenta de origen y la exige ("Elegí de qué cuenta sale el
  capital"). Después de guardar: `revalidateMyDataAndRedirect("/protected/investments")`.
- [x] **3.3** `components/investments/table.tsx` (Server Component, `getInvestments()`), tabla en
  desktop y `RecordCard` en mobile, como `components/accounts/table.tsx`. Columnas: Nombre (link al
  detalle `/protected/investments/<id>`), Tipo (`Badge`), Valor actual (`current_balance`),
  Rendimiento acumulado (`returns_total`, con signo). CDA: tasa, vencimiento, próximo cobro y badge
  de `cdaStatus` / "Cobro pendiente". Fondo: cuotapartes, último valor cuota con su fecha, y badge
  "Falta valor cuota" si `fund_missing_unit_values > 0`. Acciones: CDA → "Registrar cobro" (si hay
  `next_interest_date`) y "Registrar vencimiento" (si `matured`, 3.10); fondo → "Aportar",
  "Retirar", "Actualizar valor"; ambos → Editar y Eliminar (Eliminar va a
  `/protected/accounts/delete/<id>?returnTo=/protected/investments`, 4.7). Vacío: "No hay
  inversiones aún."
- [x] **3.4** `components/investments/interest-payment-form.tsx`: Monto (`AmountInput`, precargado
  con `estimateInterest`), Fecha (`DateTimePicker`, precargada con `next_interest_date` a las
  00:00, o `nowForInput()` si no hay), Cuenta de cobro (`AccountSelect` de cuentas bancarias,
  precargada con `payout_account_id`), Descripción (precargada "Intereses CDA <nombre>"). Texto de
  ayuda bajo el monto: "Estimado: capital × tasa. Corregilo con lo que cobraste." Llama a
  `createCdaInterestPayment` y redirige a `returnTo`.
- [x] **3.5** `components/investments/valuation-form.tsx`: muestra cuotapartes actuales y valor
  registrado; pide Valor cuota (`Input type="number" step="any"`, **no** `AmountInput`: admite
  decimales y no es un monto en guaraníes) y Fecha (`DateTimePicker`, default `nowForInput()`); en
  vivo: "<cuotapartes> cuotapartes × <valor cuota> = Gs. <valor> (+Gs. <diferencia>)" con
  `valueFor`. Si `fund_missing_unit_values > 0`, el formulario no se muestra y en su lugar dice
  "Hay aportes o retiros sin valor cuota. Completalos en el detalle del fondo." con link a
  `/protected/investments/<id>`. Llama a `registerFundValuation`; los errores de la RPC van a
  `toast.error` con su mensaje.
- [x] **3.5.1** `components/investments/fund-operation-form.tsx`, prop `direction: "in" | "out"`:
  Cuenta bancaria (`AccountSelect`, solo `bank`; "Desde" en aporte, "Hacia" en retiro), Monto
  (`AmountInput`), Valor cuota, Fecha (`DateTimePicker`), Descripción (default "Aporte a <fondo>" /
  "Retiro de <fondo>"); en vivo: "Compra <n> cuotapartes" / "Vende <n> cuotapartes" con `unitsFor`.
  Llama a `createFundOperation`.
- [x] **3.5.2** `components/investments/fund-operations-list.tsx` (`"use client"`): lista de aportes
  y retiros del fondo (de `getInvestmentMovements`) con fecha, descripción, monto con signo, valor
  cuota y cuotapartes de cada uno. El valor cuota es editable en la fila (input + botón "Guardar"
  con `updateFundUnitValue`, después `revalidatePathServer` + `router.refresh()`); las filas sin
  valor cuota muestran el badge "Falta valor cuota".
- [x] **3.6** `components/accounts/table.tsx`: filtrar a `kind === "bank"` y agregar a
  `AccountActions` un link "Convertir en inversión" (`aria-label="Convertir en inversión"`, ícono
  `TrendingUp`) a `/protected/investments/create?fromAccountId=<id>`.
- [x] **3.7** *(idea del agente, aceptada)* `components/account-select.tsx`: si alguna cuenta del
  prop tiene `kind` distinto de `bank`, renderizar dos `SelectGroup` con `SelectLabel` "Cuentas" e
  "Inversiones"; si no, la lista plana de hoy. El prop pasa a
  `Pick<Account, "id" | "name" | "color"> & { kind?: AccountKind }` para no romper a quien no pasa
  `kind`.
- [x] **3.8** *(idea del agente, aceptada)* `components/dashboard/net-worth-card.tsx`: debajo del
  total, si hay alguna inversión, una línea "Disponible Gs. X · Invertido Gs. Y" (Disponible =
  cuentas `bank`, Invertido = el resto).
- [x] **3.9** *(idea del agente, aceptada)* `components/dashboard/upcoming-interest-card.tsx`
  ("Próximos cobros de intereses"): CDA con `next_interest_date <= hoy + 7 días` (incluye los
  atrasados), con nombre, fecha (`dueLabel` / `dueTone` de `lib/debts/due.ts`), monto estimado y
  link "Registrar cobro" a `/protected/investments/<id>/interest?returnTo=/protected`. Sin CDA del
  usuario devuelve `null`; con CDA pero sin cobros cerca: "No hay cobros en los próximos 7 días."
  No sigue los filtros de la página, igual que `UpcomingDebtsCard`. Va en `app/protected/page.tsx`
  en su propia fila, a ancho completo, debajo de la fila de deudas, dentro de `Suspense` con
  `ChartCardSkeleton`.
- [x] **3.10** "Registrar vencimiento" de un CDA: `app/protected/transfers/create/page.tsx` acepta
  `?fromAccountId=&toAccountId=&amount=&returnTo=` y se los pasa a `CreateTransferForm` como
  `initialValues` parciales y `returnTo` (con `resolveReturnTo`, default `/protected/movements`); el
  formulario los usa como `defaultValues` y redirige a `returnTo`. El link del CDA arma
  `from` = el CDA, `to` = `payout_account_id`, `amount` = `current_balance`,
  `returnTo=/protected/investments`. Sin parámetros, el alta de transferencias queda exactamente
  como hoy.
- [x] **3.11** Proteger el tipo nuevo como `Transferencia`: en `lib/constants.ts`,
  `export const protectedMovementTypeIds = [transferMovementTypeId, investmentReturnMovementTypeId];`
  y usarlo en `components/movement-types/table.tsx` (sin acciones de editar/borrar) y en
  `app/protected/movement-types/{edit,delete}/[id]/page.tsx` (`notFound()`). `getMovementTypes` sigue
  excluyendo **solo** `transferMovementTypeId`.

## Fase 4 — Páginas y rutas

- [x] **4.1** `app/protected/investments/page.tsx`: título "Inversiones", botón "Nueva inversión"
  (a `/create`), dos totales arriba ("Total invertido" = Σ `current_balance`, "Rendimiento
  acumulado" = Σ `returns_total`) y `InvestmentsTable` dentro de
  `<Suspense fallback={<TableSkeleton />}>`.
- [x] **4.2** `app/protected/investments/create/page.tsx` (con `?fromAccountId=`: `getAccountById`;
  si no existe o `kind !== 'bank'` → `notFound()`; título "Convertir en inversión") y
  `edit/[id]/page.tsx` (`getInvestmentById`, `notFound()` si no existe). Ambas con `FormContainer`.
- [x] **4.3** `app/protected/investments/[id]/interest/page.tsx` (solo CDA, si no `notFound()`),
  `[id]/valuation/page.tsx` (solo fondo) y `[id]/operation/page.tsx` (solo fondo,
  `?direction=in|out`, default `in`; título "Aportar" / "Retirar"). Las tres aceptan `?returnTo=`
  con `resolveReturnTo`, default `/protected/investments/<id>`.
- [x] **4.4** *(idea del agente, aceptada; necesaria para fondos)* `app/protected/investments/[id]/page.tsx`:
  resumen (lo de la fila de 3.3), acciones, y debajo: en fondos, `FundOperationsList` (3.5.2) y la
  lista de ajustes de valor; en CDA, la lista de cobros. Las listas de rendimientos son
  `components/investments/returns-list.tsx` (fecha, cuenta, monto con signo, valor cuota si hay).
  Es la única forma de completar el valor cuota de las cuentas convertidas.
- [x] **4.5** `lib/nav-items.ts`: ítem `{ label: "Inversiones", shortLabel: "Invers.", href: "/protected/investments", icon: TrendingUp, mobilePinned: false }`
  después de "Deudas". Va al menú "Menú" de `components/mobile-nav.tsx` sin tocar la barra.
- [x] **4.6** `app/protected/accounts/edit/[id]/page.tsx`: si la cuenta tiene `kind !== 'bank'`,
  `redirect("/protected/investments/edit/<id>")`. Así el formulario de cuentas nunca edita una
  inversión (y nunca le puede marcar `is_primary`).
- [x] **4.7** `app/protected/accounts/delete/[id]/page.tsx` y `components/accounts/delete-form.tsx`:
  aceptar `?returnTo=` con `resolveReturnTo` (default `/protected/accounts`) para el link "<" de
  `FormContainer` y para la redirección después de borrar.

## Fase 5 — Cierre

- [x] **5.1** `npm run lint` y `npm run build`. Donde suele romper: los tipos generados de los
  `numeric` (1.8) y el `discriminatedUnion` con `zodResolver` en el formulario (2.2, 3.1).
- [x] **5.2** `docs/database.md`: sección "Inversiones" con `accounts.kind`, `cda_terms`,
  `movements.investment_account_id` y `fund_unit_value`, la tabla de las seis RPC, el tipo fijo,
  por qué las cuotapartes se calculan y el valor cuota vive en los movimientos, por qué el ajuste
  apunta a un valor absoluto, y **la excepción a la regla de transferencias** (restricción 6) en la
  sección Transferencias. Agregar `cda_terms` a la tabla de "Modelo de pertenencia".
- [x] **5.3** `CLAUDE.md`: sección "Inversiones (`app/protected/investments`)" con estructura y
  reglas: (1) rendimientos solo por RPC (`create_cda_interest_payment`, `register_fund_valuation`);
  aportes y retiros por `create_fund_operation`; (2) no agregar `investment_account_id` ni
  `fund_unit_value` a `movementSchema`; (3) las cuotapartes se calculan, el valor cuota vive en
  `movements`; (4) `/protected/accounts` lista solo `kind = 'bank'`, `getAccounts()` devuelve todo.
  Mencionar `investmentReturnMovementTypeId` / `protectedMovementTypeIds` junto a la regla de
  `Transferencia`.
- [x] **5.4** Notas de cierre al final de este documento — *las escribe el orquestador al terminar
  las pruebas, no el implementador.*

## Criterios de prueba

Tests en `e2e/investments.spec.ts`, nombrados con el id. Las cuentas bancarias de prueba se crean
con `qaSupabase()` (`e2e/helpers/supabase.ts`) y nombres de `uniqueName("investments", …)`; las
inversiones, por la UI salvo que el criterio diga otra cosa. **Cada test borra todas las cuentas
que creó** (el `ON DELETE CASCADE` se lleva sus movimientos). Montos en el formato de la app
(`Gs. 1.000.000`). Fecha "hoy" = `todayInAppTimeZone()`.

- **P.1** (1.1, 1.2, 1.5, 3.1, 3.2, 3.3, 3.6, 4.1, 4.2) — Con una cuenta bancaria con un `credit`
  de Gs. 20.000.000, crear desde `/protected/investments/create` un CDA "CDA test" de capital
  Gs. 12.000.000, tasa 10, frecuencia Mensual, cuenta de cobro y de origen = esa cuenta ⇒ redirige a
  `/protected/investments`, el CDA aparece con valor Gs. 12.000.000 y badge "CDA"; no aparece en
  `/protected/accounts`; la cuenta bancaria muestra Gs. 8.000.000.
- **P.2** (1.5, 3.2, 3.6, 4.2) — Con una cuenta bancaria con un `credit` de Gs. 5.000.000, en
  `/protected/accounts` "Convertir en inversión" → Fondo mutuo → guardar ⇒ la cuenta desaparece de
  `/protected/accounts`, aparece en `/protected/investments` con Gs. 5.000.000 y "Falta valor
  cuota", y el movimiento sigue en `/protected/movements?accountId=<id>`.
- **P.3** (2.2, 3.1) — Validación del alta de CDA: vencimiento igual o anterior al inicio ⇒ "El
  vencimiento debe ser posterior al inicio"; tasa 0 o 150 ⇒ "La tasa debe estar entre 0 y 100"; sin
  cuenta de cobro ⇒ "Elegí la cuenta de cobro"; CDA nuevo sin cuenta de origen ⇒ "Elegí de qué
  cuenta sale el capital". No se crea nada.
- **P.4** (1.6, 1.8, 2.3, 3.4, 4.3) — Con el CDA de P.1 (inicio = hoy − 1 mes) ⇒ la tabla muestra
  "Cobro pendiente" y próximo cobro = inicio + 1 mes. "Registrar cobro" ⇒ el monto viene precargado
  con Gs. 100.000 y la cuenta de cobro seleccionada; al guardar, la cuenta bancaria sube
  Gs. 100.000, el CDA sigue en Gs. 12.000.000, el rendimiento acumulado es Gs. 100.000 y el próximo
  cobro pasa a inicio + 2 meses. El movimiento aparece en `/protected/movements` con tipo
  "Rendimientos de inversiones".
- **P.5** (1.7.1, 3.5.1, 4.3) — Con una cuenta bancaria con Gs. 20.000.000 y un fondo nuevo vacío,
  "Aportar" Gs. 10.000.000 a valor cuota 1250 ⇒ el formulario muestra "Compra 8.000 cuotapartes"
  antes de guardar; después: banco Gs. 10.000.000, fondo Gs. 10.000.000, la tabla muestra 8.000
  cuotapartes y último valor cuota 1.250.
- **P.6** (1.7, 1.8, 3.5) — Sobre P.5, "Actualizar valor" con 1300 ⇒ antes de guardar muestra
  "8.000 cuotapartes × 1.300 = Gs. 10.400.000 (+Gs. 400.000)"; después el fondo vale
  Gs. 10.400.000 y el rendimiento acumulado es Gs. 400.000. Luego con 1200 ⇒ Gs. 9.600.000 y
  rendimiento −Gs. 400.000.
- **P.7** (1.7) — Sobre P.6, "Actualizar valor" con 1200 otra vez ⇒ toast "El valor del fondo no
  cambió" y el saldo no cambia.
- **P.8** (1.7, 3.5, 3.5.2, 4.4) — Con el fondo convertido de P.2 ⇒ `/protected/investments/<id>/valuation`
  muestra "Hay aportes o retiros sin valor cuota…" sin formulario. En el detalle, poner valor cuota
  1000 en el aporte y "Guardar" ⇒ muestra 5.000 cuotapartes; "Actualizar valor" con 1100 ⇒ el fondo
  vale Gs. 5.500.000.
- **P.9** (1.7.1) — Sobre P.5 (8.000 cuotapartes), "Retirar" Gs. 20.000.000 a valor cuota 1250 ⇒
  toast "El retiro supera las cuotapartes del fondo" y nada cambia. Retirar Gs. 1.250.000 a 1250 ⇒
  quedan 7.000 cuotapartes y el banco sube Gs. 1.250.000.
- **P.10** (1.7) — Sobre P.5, "Actualizar valor" con fecha de ayer (anterior al aporte de hoy) ⇒
  toast "La fecha no puede ser anterior al último aporte o retiro".
- **P.11** (3.9) — Con un CDA mensual cuyo inicio = hoy + 3 días − 1 mes ⇒ el dashboard
  (`/protected`) muestra el card "Próximos cobros de intereses" con ese CDA y un link "Registrar
  cobro" que lleva a `/protected/investments/<id>/interest?returnTo=%2Fprotected`.
- **P.12** (3.8) — Leer el "Invertido" del card "Patrimonio total"; crear un fondo y aportarle
  Gs. 1.000.000 ⇒ "Invertido" sube exactamente Gs. 1.000.000 y el total no cambia (la plata salió
  de una cuenta del propio test).
- **P.13** (4.6) — `/protected/accounts/edit/<id del CDA>` redirige a
  `/protected/investments/edit/<id>`.
- **P.14** (3.10, 2.3) — Con un CDA ya vencido (inicio hoy − 13 meses, vencimiento hoy − 1 mes,
  creado con cuenta de origen) ⇒ badge "Vencido"; "Registrar vencimiento" abre
  `/protected/transfers/create` con origen = el CDA, destino = la cuenta de cobro y monto = el
  capital; al crear, vuelve a `/protected/investments` y el CDA muestra "Finalizado" con Gs. 0.
- **P.15** (3.7) — Con una cuenta bancaria y un fondo creados por el test, el select de cuenta de
  `/protected/movements/create` muestra los grupos "Cuentas" e "Inversiones", y el fondo está bajo
  "Inversiones".
- **P.16** (3.3, 4.5) — Mobile (390 px): el menú "Menú" de la barra inferior tiene "Inversiones" y
  `/protected/investments` muestra las inversiones como tarjetas, sin desborde horizontal.
- **P.17** (3.11) — En `/protected/movement-types`, la fila "Rendimientos de inversiones" no tiene
  acciones de editar ni eliminar; `/protected/movement-types/edit/b3c1d2e4-5f60-4a71-8b92-c3d4e5f60718`
  muestra 404.
- **P.18** (4.7) — Eliminar un fondo desde `/protected/investments` lleva a la página de borrado de
  cuentas y, al confirmar, vuelve a `/protected/investments` y el fondo ya no está.

**No cubierto por e2e:**

- **Calendario de cobros con fin de mes** (inicio el 31/01, mensual: 28/02, 31/03, 30/04…, nunca
  28 después de febrero) — depende de fechas fijas que el test no puede crear sin falsear "hoy".
  Se verifica con una consulta a `get_investments_status` logueado como usuario, insertando
  `interest_payments_count` cobros, o a mano.
- **RLS de `cda_terms` y las validaciones de pertenencia de las RPC** — necesitan dos usuarios. Se
  verifican con las consultas de `docs/database.md` (Row Level Security) y llamando a las RPC con un
  id ajeno.
- **Los CHECK de `movements`** (`movements_investment_exclusive_check`,
  `movements_fund_unit_value_check`) — sin UI que los alcance; se verifican con un `insert` directo
  que tiene que fallar.
- **Conservación de `fund_unit_value` al editar o mover en el calendario un aporte** (restricción
  5) — se puede probar a mano: editar el monto del aporte desde `/protected/transfers/edit/<id>` y
  ver que el detalle del fondo conserva el valor cuota y recalcula las cuotapartes.
- **Que la migración no choque con un tipo existente** (1.4) — lo verifica el implementador antes de
  `db:push`.

## Fuera de alcance

- **Inversiones como entidad separada de `accounts`** — se eligió cuenta con `kind` (ver
  Decisiones).
- **Registrar el valor total del extracto del fondo, o solo ganancias al rescatar** — reemplazado
  por cuotapartes.
- **Calcular el valor del fondo al leer sin movimientos de ajuste** — descartado: obliga a
  reemplazar `current_balance` en todos los consumidores.
- **Excluir los ajustes de fondos (o todos los rendimientos) de Ingresos/Egresos** — el usuario
  eligió que cuenten. No tocar `get_movements_totals` ni `get_monthly_flow`.
- **Campo "Valor cuota" en el formulario de transferencias** — descartado para no cambiar la firma
  de `create_transfer` / `update_transfer`; se usa el formulario propio (3.5.1).
- **CDA solo con botón "Registrar cobro", sin calendario** — descartado a favor del calendario.
- **Guardar las cuotapartes exactas que informa el banco en lugar del valor cuota** — se guarda el
  valor cuota, como lo anota el usuario. Si la diferencia de redondeo molesta, haría falta una
  columna `fund_units` en el movimiento.
- **Moneda extranjera (CDA o fondos en USD)** — toda la app trabaja en guaraníes.
- **Retención de IRP y comisiones de fondos** — se cargan los montos netos.
- **Renovación automática de un CDA** — se edita el vencimiento a mano.
- **Ganancia por aporte (lotes, FIFO)** — solo se muestra la ganancia total del fondo.
- **Gráfico de evolución del valor cuota o del valor del fondo.**
- **Cambiar el tipo de una inversión (CDA ↔ fondo) o volverla cuenta bancaria** — el tipo queda
  deshabilitado al editar; para deshacer, editar `accounts.kind` a mano.
- **Cobrar intereses en una cuenta que no sea `bank`.**
- **Notificaciones fuera de la app.**

## Riesgos conocidos

- **Diferencias de redondeo con el banco:** las cuotapartes son monto ÷ valor cuota con
  `numeric(20,6)`; el banco puede informar otro redondeo, y el valor calculado puede diferir en
  algunos guaraníes del extracto.
- **Editar o borrar rendimientos desde `/protected/movements`:** se permite. Borrar un ajuste de
  fondo baja el saldo hasta la próxima actualización (que lo corrige); borrar un interés "des-cobra"
  ese período. Mover un ajuste a otra cuenta lo dejaría con `investment_account_id` apuntando al
  fondo pero en otra cuenta: suma al rendimiento sin mover el saldo del fondo. No se bloquea.
- **Transferencia que deja de tocar al fondo:** si se edita un aporte y se cambia la cuenta del
  fondo por otra, `fund_unit_value` viaja con la fila (restricción 5). En otra cuenta bancaria no
  tiene efecto; en otro fondo se contaría como aporte a ese valor cuota.
- **Lo que este plan toca y ya funciona:** `components/accounts/table.tsx` (filtro y acción
  nueva), `account-select.tsx` (lo usan movimientos, transferencias, filtros, deudas, importación),
  `net-worth-card.tsx`, `transfers/create` (nuevos parámetros opcionales), la página de borrado de
  cuentas (`returnTo`), y las pantallas de tipos de movimiento (`protectedMovementTypeIds`).
  Verificar con `npm run test:e2e` completo: `transfers.spec.ts` y `dashboard.spec.ts` cubren las
  pantallas que más se tocan.
- **Las cuentas que hoy son inversiones siguen siendo bancarias hasta que el usuario las
  convierta**; hasta entonces el "Invertido" del dashboard no las cuenta.
- **El primer "Actualizar valor" de un fondo convertido** puede generar un ajuste grande: es la
  diferencia acumulada entre lo que se cargó a mano y el valor real. Es correcto, pero aparece
  entero como ingreso o egreso del mes en que se registra.

## Registro de ejecución

**2026-12-07** — Inicio de la ejecución con `ejecutar-plan`. Árbol limpio salvo el propio plan
(sin trackear) y `.claude/worktrees/`. Credenciales de QA presentes en `.env.local`.

### Ronda 1 — implementador

Hechos: 1.1–1.9, 2.1–2.5, 3.1–3.11, 4.1–4.7, 5.1–5.3 (todos `[x]`; 5.4 queda para el cierre).
`npm run lint` y `npm run build` OK. Migración `20261207230834_add_investments.sql` aplicada al
remoto (`db:push` → `db:pull` → `db:types`); el `db:pull` reescribió `supabase/schemas` en formato
pg-delta. Verificó antes del push que el tipo "Rendimientos de inversiones" / su UUID no existían.

Desvíos declarados:
- Archivos extra: `components/investments/investment-info.tsx` (acciones y badges compartidos),
  `components/investments/totals.tsx`; `signedCurrency` en `lib/investments/fund.ts`;
  `investmentDetailFields` exportada desde `components/investments/table.tsx`.
- `investments.client.ts` pasa los args de `create_investment`/`update_investment` con `as never`
  (los tipos generados no marcan nullables los parámetros que aceptan `null`).
- "Elegí de qué cuenta sale el capital" se valida en un resolver envolvente de `create-form.tsx`,
  no en el schema.
- `returnTo`: acciones de la tabla vuelven a `/protected/investments`, las del detalle al detalle;
  "Registrar vencimiento" siempre a `/protected/investments`.
- Al convertir una cuenta existente, el alta oculta "Cuenta de origen".
- Observación: `interest_payments_count` también cuenta ajustes de fondos (la UI no lo usa en fondos).

### Ronda 1 — tester

`e2e/investments.spec.ts` (18 tests; P.6 y P.7 juntos) + `e2e/helpers/investments.ts`. Pasan P.1,
P.3, P.5, P.6/P.7, P.9, P.10, P.13, P.14, P.15, P.16, P.17, P.18. Suite completa: 41 pasan, 41 fallan.

- **I-1 [bug, bloqueante]** — La FK nueva `movements.investment_account_id` (1.3) deja dos relaciones
  `movements` → `accounts`; todo embed `accounts!inner(...)` sin desambiguar falla con "Could not
  embed because more than one relationship was found". Rompe `/protected/movements`, el dashboard
  (movimientos recientes, mayores gastos) y `/protected/investments/[id]`. Hace fallar P.2, P.4,
  P.8, P.11, P.12 y 36 tests de specs anteriores. → implementador.
- **I-2 [plan]** — "Registrar vencimiento" (3.10) no precarga la descripción y el formulario de
  transferencias la exige; el plan no dice nada. → usuario.
- **I-3 [menor]** — `signedCurrency` usa guion simple (`-Gs. 400.000`); el plan escribe `−`. Los
  tests usan el guion. → usuario.

### Ronda 2 — implementador

- **I-1** corregida: embeds desambiguados con `accounts!movements_account_id_fkey!inner(...)` en
  `lib/services/movements.ts` (`MOVEMENT_COLUMNS` y el select de `external_id`),
  `lib/services/transfers.ts` y `lib/services/investments.ts`. Las RPC usan `join` explícito y no
  se ven afectadas. lint/build OK.
- **I-2** — Decisión del usuario: precargar "Vencimiento <nombre del CDA>", editable. → implementador.
- **I-3** — Decisión del usuario: queda el guion simple (`-Gs. 400.000`); sin cambios.
- **I-2** corregida: el enlace "Registrar vencimiento" agrega `?description=Vencimiento <nombre>`;
  `transfers/create` acepta `description` opcional (tope 255) como valor inicial editable.
  Archivos: `components/investments/investment-info.tsx`,
  `app/protected/transfers/create/page.tsx`, `components/transfers/create-form.tsx`. lint/build OK.

### Ronda 2 — tester

I-1 e I-2 verificadas. P.14 ajustado para comprobar la descripción precargada. P.8 falló una vez
por un locator del test demasiado amplio (`getByText("Cuotapartes")`), acotado; no era bug de la
app. `e2e/investments.spec.ts`: P.1–P.18 pasan. Suite completa: **82 pasan, 0 fallan** (6,5 min).
Sin cuentas `e2e-investments-*` sobrantes en la base.

## Notas de cierre

**Hecho:** todos los puntos de las fases 1 a 5. Migración
`supabase/migrations/20261207230834_add_investments.sql` aplicada al Supabase remoto el
2026-12-07 (el `db:pull` reescribió `supabase/schemas` en formato pg-delta).

**Desvíos del plan:**
- **Embeds de `accounts` desambiguados (I-1).** El plan no previó que la FK nueva
  `movements.investment_account_id` deja dos relaciones `movements` → `accounts`, y que PostgREST
  rechaza entonces todo embed `accounts!inner(...)` sin nombre. Todas las lecturas con join
  (`lib/services/{movements,transfers,investments}.ts`) usan ahora
  `accounts!movements_account_id_fkey!inner(...)`. **Toda consulta nueva que embeba `accounts`
  desde `movements` tiene que nombrar la FK.** Como la migración se aplicó antes de este arreglo,
  cualquier despliegue con el código anterior queda roto en movimientos y dashboard hasta que se
  despliegue este cambio.
- **Descripción precargada en "Registrar vencimiento" (I-2, decisión del usuario).**
  `transfers/create` acepta además `?description=` (tope 255); el enlace manda
  "Vencimiento <nombre del CDA>", editable.
- **Signo negativo (I-3, decisión del usuario):** guion simple (`-Gs. 400.000`), no `−`.
- Archivos no listados en el plan: `components/investments/investment-info.tsx` (acciones y
  badges compartidos), `components/investments/totals.tsx`; `signedCurrency` en
  `lib/investments/fund.ts`; `investmentDetailFields` exportada desde
  `components/investments/table.tsx`.
- `investments.client.ts` pasa los argumentos de `create_investment` / `update_investment` con
  `as never`: los tipos generados no marcan como nullables parámetros que la RPC acepta en `null`.
- "Elegí de qué cuenta sale el capital" se valida en un resolver envolvente de `create-form.tsx`,
  no en el schema Zod.
- `returnTo`: las acciones de la tabla vuelven a `/protected/investments`, las del detalle al
  detalle, y "Registrar vencimiento" siempre a `/protected/investments`. Al convertir una cuenta
  existente, el alta oculta "Cuenta de origen".

**Observación sin acción:** `interest_payments_count` de `get_investments_status` también cuenta los
ajustes de un fondo; la UI solo lo usa para CDA.

**Tests:** `e2e/investments.spec.ts` (P.1–P.18; P.6 y P.7 en un solo test) y
`e2e/helpers/investments.ts`. Corren con `npm run test:e2e`.

**No verificado** (fuera de e2e, como preveía el plan; ninguno se verificó a mano todavía):
- Calendario de cobros con fin de mes (inicio el 31/01, mensual ⇒ 28/02, 31/03, 30/04…).
- RLS de `cda_terms` y las validaciones de pertenencia de las RPC con un id ajeno (requiere dos
  usuarios).
- Los CHECK `movements_investment_exclusive_check` y `movements_fund_unit_value_check`.
- Conservación de `fund_unit_value` al editar el monto de un aporte desde
  `/protected/transfers/edit/<id>` o al moverlo en el calendario.
- Los `fetch failed` de Supabase en el middleware y los timeouts por compilación en frío de
  `next dev` que vio el tester se trataron como entorno (mitigados con timeouts en el spec), no
  como incidencias.
