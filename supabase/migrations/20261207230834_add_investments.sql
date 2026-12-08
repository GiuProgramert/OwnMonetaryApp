-- Inversiones: CDA y fondos mutuos. Ver docs/plans/investments-implementation.md.

alter table public.accounts add column kind text not null default 'bank';
alter table public.accounts add constraint accounts_kind_check check (kind in ('bank', 'cda', 'mutual_fund'));
comment on column public.accounts.kind is 'Tipo de cuenta: bank (cuenta bancaria), cda (certificado de depósito de ahorro; sus datos están en cda_terms) o mutual_fund (fondo mutuo, por cuotapartes).';

CREATE TABLE "public"."cda_terms" (
  "account_id"          uuid                     NOT NULL,
  "user_id"             uuid                     NOT NULL DEFAULT auth.uid(),
  "institution"         text,
  "principal"           numeric(15,2)            NOT NULL,
  "annual_rate"         numeric(7,4)             NOT NULL,
  "start_date"          date                     NOT NULL,
  "maturity_date"       date                     NOT NULL,
  "interest_frequency"  text                     NOT NULL,
  "payout_account_id"   uuid,
  "created_at"          timestamp with time zone DEFAULT now(),
  "updated_at"          timestamp with time zone DEFAULT now(),
  CONSTRAINT "cda_terms_pkey" PRIMARY KEY (account_id),
  CONSTRAINT "cda_terms_account_id_fkey" FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE,
  CONSTRAINT "cda_terms_payout_account_id_fkey" FOREIGN KEY (payout_account_id) REFERENCES public.accounts(id) ON DELETE SET NULL,
  CONSTRAINT "cda_terms_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id),
  CONSTRAINT "cda_terms_principal_check" CHECK ((principal > (0)::numeric)),
  CONSTRAINT "cda_terms_annual_rate_check" CHECK (((annual_rate > (0)::numeric) AND (annual_rate <= (100)::numeric))),
  CONSTRAINT "cda_terms_frequency_check" CHECK ((interest_frequency = ANY (ARRAY['monthly'::text, 'quarterly'::text, 'semiannual'::text, 'annual'::text, 'at_maturity'::text]))),
  CONSTRAINT "cda_terms_dates_check" CHECK ((maturity_date > start_date))
);

ALTER TABLE "public"."cda_terms"
  ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trigger_cda_terms_updated_at
  BEFORE UPDATE ON public.cda_terms
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at();

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."cda_terms" TO "anon", "authenticated", "postgres", "service_role";

CREATE INDEX idx_cda_terms_user ON public.cda_terms USING btree (user_id);

CREATE POLICY "Users can create own cda_terms" ON "public"."cda_terms"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Users can delete own cda_terms" ON "public"."cda_terms"
  FOR DELETE
  TO "authenticated"
  USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Users can update own cda_terms" ON "public"."cda_terms"
  FOR UPDATE
  TO "authenticated"
  USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Users can view own cda_terms" ON "public"."cda_terms"
  FOR SELECT
  TO "authenticated"
  USING ((user_id = ( SELECT auth.uid() AS uid)));

alter table public.movements add column investment_account_id uuid;
alter table public.movements add constraint movements_investment_account_id_fkey
  foreign key (investment_account_id) references public.accounts(id) on delete set null;
create index idx_movements_investment_account on public.movements using btree (investment_account_id);
alter table public.movements add constraint movements_investment_exclusive_check
  check (investment_account_id is null or (transfer_id is null and debt_id is null));
comment on column public.movements.investment_account_id is 'Inversión (CDA o fondo mutuo) a la que pertenece este rendimiento: interés de CDA o ajuste de valor de un fondo. Solo se escribe por RPC.';

alter table public.movements add column fund_unit_value numeric(20,6);
alter table public.movements add constraint movements_fund_unit_value_check
  check (fund_unit_value is null or fund_unit_value > 0);
comment on column public.movements.fund_unit_value is 'Valor cuota del fondo mutuo en este aporte, retiro o ajuste. Las cuotapartes se calculan, no se guardan.';

-- Tipo fijo de los rendimientos. El id es contrato con lib/constants.ts (investmentReturnMovementTypeId).
insert into public.movement_types (id, name, color, exclude_from_expense_charts)
values ('b3c1d2e4-5f60-4a71-8b92-c3d4e5f60718', 'Rendimientos de inversiones', '#10B981', true);

CREATE OR REPLACE FUNCTION public.create_investment (
  p_account_id         uuid,
  p_name               text,
  p_color              text,
  p_kind               text,
  p_institution        text,
  p_principal          numeric,
  p_annual_rate        numeric,
  p_start_date         date,
  p_maturity_date      date,
  p_interest_frequency text,
  p_payout_account_id  uuid,
  p_funding_account_id uuid
)
  RETURNS uuid
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_account_id uuid;
  v_is_new     boolean := p_account_id is null;
begin
  if p_kind is null or p_kind not in ('cda', 'mutual_fund') then
    raise exception 'El tipo de inversión debe ser CDA o fondo mutuo';
  end if;

  if p_kind = 'cda' then
    if p_principal is null or p_principal <= 0 then
      raise exception 'El capital debe ser mayor a cero';
    end if;
    if p_annual_rate is null or p_annual_rate <= 0 or p_annual_rate > 100 then
      raise exception 'La tasa debe estar entre 0 y 100';
    end if;
    if p_start_date is null or p_maturity_date is null or p_maturity_date <= p_start_date then
      raise exception 'El vencimiento debe ser posterior al inicio';
    end if;
    if p_interest_frequency is null
       or p_interest_frequency not in ('monthly', 'quarterly', 'semiannual', 'annual', 'at_maturity') then
      raise exception 'Frecuencia de pago inválida';
    end if;
    if p_payout_account_id is null
       or (select count(*) from public.accounts
           where id = p_payout_account_id
             and user_id = (select auth.uid())
             and kind = 'bank') <> 1 then
      raise exception 'La cuenta de cobro no existe, no te pertenece o no es una cuenta bancaria';
    end if;
    if v_is_new and (p_funding_account_id is null
       or (select count(*) from public.accounts
           where id = p_funding_account_id
             and user_id = (select auth.uid())
             and kind = 'bank') <> 1) then
      raise exception 'La cuenta de origen no existe, no te pertenece o no es una cuenta bancaria';
    end if;
  end if;

  if v_is_new then
    insert into public.accounts (name, color, kind, is_primary)
    values (p_name, p_color, p_kind, false)
    returning id into v_account_id;
  else
    update public.accounts
    set name = p_name, color = p_color, kind = p_kind, is_primary = false
    where id = p_account_id
      and user_id = (select auth.uid())
      and kind = 'bank'
    returning id into v_account_id;

    if v_account_id is null then
      raise exception 'La cuenta no existe, no te pertenece o ya es una inversión';
    end if;
  end if;

  if p_kind = 'cda' then
    insert into public.cda_terms (
      account_id, institution, principal, annual_rate, start_date, maturity_date,
      interest_frequency, payout_account_id
    )
    values (
      v_account_id, nullif(trim(p_institution), ''), p_principal, p_annual_rate, p_start_date,
      p_maturity_date, p_interest_frequency, p_payout_account_id
    );

    if v_is_new then
      perform public.create_transfer(
        p_funding_account_id, v_account_id, p_principal, p_start_date::timestamp, 'Capital CDA ' || p_name
      );
    end if;
  end if;

  return v_account_id;
end;
$function$;

GRANT EXECUTE ON FUNCTION "public"."create_investment"(uuid, text, text, text, text, numeric, numeric, date, date, text, uuid, uuid) TO PUBLIC, "anon", "authenticated", "postgres", "service_role";

CREATE OR REPLACE FUNCTION public.update_investment (
  p_account_id         uuid,
  p_name               text,
  p_color              text,
  p_institution        text,
  p_principal          numeric,
  p_annual_rate        numeric,
  p_start_date         date,
  p_maturity_date      date,
  p_interest_frequency text,
  p_payout_account_id  uuid
)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_kind text;
begin
  select kind into v_kind
  from public.accounts
  where id = p_account_id
    and user_id = (select auth.uid())
    and kind <> 'bank';

  if v_kind is null then
    raise exception 'La inversión no existe o no te pertenece';
  end if;

  if v_kind = 'cda' then
    if p_principal is null or p_principal <= 0 then
      raise exception 'El capital debe ser mayor a cero';
    end if;
    if p_annual_rate is null or p_annual_rate <= 0 or p_annual_rate > 100 then
      raise exception 'La tasa debe estar entre 0 y 100';
    end if;
    if p_start_date is null or p_maturity_date is null or p_maturity_date <= p_start_date then
      raise exception 'El vencimiento debe ser posterior al inicio';
    end if;
    if p_interest_frequency is null
       or p_interest_frequency not in ('monthly', 'quarterly', 'semiannual', 'annual', 'at_maturity') then
      raise exception 'Frecuencia de pago inválida';
    end if;
    if p_payout_account_id is null
       or (select count(*) from public.accounts
           where id = p_payout_account_id
             and user_id = (select auth.uid())
             and kind = 'bank') <> 1 then
      raise exception 'La cuenta de cobro no existe, no te pertenece o no es una cuenta bancaria';
    end if;
  end if;

  update public.accounts
  set name = p_name, color = p_color
  where id = p_account_id;

  if v_kind = 'cda' then
    update public.cda_terms
    set institution = nullif(trim(p_institution), ''),
        principal = p_principal,
        annual_rate = p_annual_rate,
        start_date = p_start_date,
        maturity_date = p_maturity_date,
        interest_frequency = p_interest_frequency,
        payout_account_id = p_payout_account_id
    where account_id = p_account_id;
  end if;
end;
$function$;

GRANT EXECUTE ON FUNCTION "public"."update_investment"(uuid, text, text, text, numeric, numeric, date, date, text, uuid) TO PUBLIC, "anon", "authenticated", "postgres", "service_role";

CREATE OR REPLACE FUNCTION public.create_cda_interest_payment (
  p_cda_account_id uuid,
  p_account_id     uuid,
  p_amount         numeric,
  p_date           timestamp without time zone,
  p_description    text
)
  RETURNS uuid
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_movement_id uuid;
  -- UUID fijo del tipo "Rendimientos de inversiones". Es contrato con lib/constants.ts (investmentReturnMovementTypeId).
  v_type_id     uuid := 'b3c1d2e4-5f60-4a71-8b92-c3d4e5f60718';
begin
  if (select count(*) from public.accounts
      where id = p_cda_account_id
        and user_id = (select auth.uid())
        and kind = 'cda') <> 1 then
    raise exception 'El CDA no existe o no te pertenece';
  end if;

  if (select count(*) from public.accounts
      where id = p_account_id
        and user_id = (select auth.uid())
        and kind = 'bank') <> 1 then
    raise exception 'La cuenta de cobro no existe, no te pertenece o no es una cuenta bancaria';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'El monto debe ser mayor a cero';
  end if;

  insert into public.movements (account_id, movement_type_id, date, description, amount, type, investment_account_id)
  values (p_account_id, v_type_id, p_date, p_description, p_amount, 'credit', p_cda_account_id)
  returning id into v_movement_id;

  return v_movement_id;
end;
$function$;

GRANT EXECUTE ON FUNCTION "public"."create_cda_interest_payment"(uuid, uuid, numeric, timestamp WITHOUT time zone, text) TO PUBLIC, "anon", "authenticated", "postgres", "service_role";

CREATE OR REPLACE FUNCTION public.register_fund_valuation (
  p_account_id uuid,
  p_unit_value numeric,
  p_date       timestamp without time zone
)
  RETURNS uuid
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_movement_id uuid;
  v_balance     numeric;
  v_missing     integer;
  v_last_date   timestamp without time zone;
  v_units       numeric;
  v_target      numeric;
  v_diff        numeric;
  -- UUID fijo del tipo "Rendimientos de inversiones". Es contrato con lib/constants.ts (investmentReturnMovementTypeId).
  v_type_id     uuid := 'b3c1d2e4-5f60-4a71-8b92-c3d4e5f60718';
begin
  select current_balance into v_balance
  from public.accounts
  where id = p_account_id
    and user_id = (select auth.uid())
    and kind = 'mutual_fund';

  if not found then
    raise exception 'El fondo no existe o no te pertenece';
  end if;

  if p_unit_value is null or p_unit_value <= 0 then
    raise exception 'El valor cuota debe ser mayor a cero';
  end if;

  -- Aportes y retiros del fondo (incluye transferencias: ver docs/database.md, Inversiones).
  select
    count(*) filter (where m.fund_unit_value is null),
    max(m.date),
    coalesce(sum(
      case when m.type = 'credit' then m.amount else -m.amount end / m.fund_unit_value
    ) filter (where m.fund_unit_value is not null), 0)
  into v_missing, v_last_date, v_units
  from public.movements m
  where m.account_id = p_account_id
    and m.investment_account_id is null;

  if v_missing > 0 then
    raise exception 'Hay aportes o retiros sin valor cuota';
  end if;

  if v_last_date is not null and p_date < v_last_date then
    raise exception 'La fecha no puede ser anterior al último aporte o retiro';
  end if;

  v_target := round(v_units * p_unit_value, 0);
  v_diff := v_target - coalesce(v_balance, 0);

  if v_diff = 0 then
    raise exception 'El valor del fondo no cambió';
  end if;

  insert into public.movements (
    account_id, movement_type_id, date, description, amount, type, investment_account_id, fund_unit_value
  )
  values (
    p_account_id, v_type_id, p_date, 'Actualización de valor cuota', abs(v_diff),
    case when v_diff > 0 then 'credit' else 'debit' end,
    p_account_id, p_unit_value
  )
  returning id into v_movement_id;

  return v_movement_id;
end;
$function$;

GRANT EXECUTE ON FUNCTION "public"."register_fund_valuation"(uuid, numeric, timestamp WITHOUT time zone) TO PUBLIC, "anon", "authenticated", "postgres", "service_role";

CREATE OR REPLACE FUNCTION public.create_fund_operation (
  p_fund_account_id uuid,
  p_bank_account_id uuid,
  p_direction       text,
  p_amount          numeric,
  p_unit_value      numeric,
  p_date            timestamp without time zone,
  p_description     text
)
  RETURNS uuid
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
  v_transfer_id uuid;
  v_units       numeric;
begin
  if (select count(*) from public.accounts
      where id = p_fund_account_id
        and user_id = (select auth.uid())
        and kind = 'mutual_fund') <> 1 then
    raise exception 'El fondo no existe o no te pertenece';
  end if;

  if (select count(*) from public.accounts
      where id = p_bank_account_id
        and user_id = (select auth.uid())
        and kind = 'bank') <> 1 then
    raise exception 'La cuenta no existe, no te pertenece o no es una cuenta bancaria';
  end if;

  if p_direction is null or p_direction not in ('in', 'out') then
    raise exception 'La dirección debe ser aporte o retiro';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'El monto debe ser mayor a cero';
  end if;

  if p_unit_value is null or p_unit_value <= 0 then
    raise exception 'El valor cuota debe ser mayor a cero';
  end if;

  if p_direction = 'out' then
    select coalesce(sum(
      case when m.type = 'credit' then m.amount else -m.amount end / m.fund_unit_value
    ), 0)
    into v_units
    from public.movements m
    where m.account_id = p_fund_account_id
      and m.investment_account_id is null
      and m.fund_unit_value is not null;

    if p_amount / p_unit_value > v_units then
      raise exception 'El retiro supera las cuotapartes del fondo';
    end if;
  end if;

  if p_direction = 'in' then
    v_transfer_id := public.create_transfer(p_bank_account_id, p_fund_account_id, p_amount, p_date, p_description);
  else
    v_transfer_id := public.create_transfer(p_fund_account_id, p_bank_account_id, p_amount, p_date, p_description);
  end if;

  update public.movements
  set fund_unit_value = p_unit_value
  where transfer_id = v_transfer_id
    and account_id = p_fund_account_id;

  return v_transfer_id;
end;
$function$;

GRANT EXECUTE ON FUNCTION "public"."create_fund_operation"(uuid, uuid, text, numeric, numeric, timestamp WITHOUT time zone, text) TO PUBLIC, "anon", "authenticated", "postgres", "service_role";

CREATE OR REPLACE FUNCTION public.get_investments_status (
  p_account_id uuid DEFAULT NULL::uuid
)
  RETURNS TABLE (
    account_id                uuid,
    name                      text,
    color                     text,
    kind                      text,
    current_balance           bigint,
    institution               text,
    principal                 bigint,
    annual_rate               numeric,
    start_date                date,
    maturity_date             date,
    interest_frequency        text,
    payout_account_id         uuid,
    payout_account_name       text,
    returns_total             bigint,
    interest_payments_count   integer,
    next_interest_date        date,
    fund_units                numeric,
    fund_net_invested         bigint,
    fund_missing_unit_values  integer,
    fund_last_unit_value      numeric,
    fund_last_unit_value_date timestamp without time zone
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  select
    a.id as account_id,
    a.name::text,
    a.color::text,
    a.kind,
    coalesce(a.current_balance, 0)::bigint as current_balance,
    t.institution,
    t.principal::bigint,
    t.annual_rate,
    t.start_date,
    t.maturity_date,
    t.interest_frequency,
    t.payout_account_id,
    pa.name::text as payout_account_name,
    coalesce(r.returns_total, 0)::bigint as returns_total,
    coalesce(r.payments_count, 0)::int as interest_payments_count,
    case
      when a.kind <> 'cda' then null
      when t.interest_frequency = 'at_maturity' then
        case when coalesce(r.payments_count, 0) = 0 then t.maturity_date else null end
      else
        case
          -- Siempre desde start_date, nunca encadenado mes a mes (31/01 + 1 mes = 28/02).
          when (t.start_date + make_interval(
            months => (coalesce(r.payments_count, 0)::int + 1) * (
              case t.interest_frequency
                when 'monthly' then 1
                when 'quarterly' then 3
                when 'semiannual' then 6
                else 12
              end)
          ))::date > t.maturity_date then null
          else (t.start_date + make_interval(
            months => (coalesce(r.payments_count, 0)::int + 1) * (
              case t.interest_frequency
                when 'monthly' then 1
                when 'quarterly' then 3
                when 'semiannual' then 6
                else 12
              end)
          ))::date
        end
    end as next_interest_date,
    case when a.kind = 'mutual_fund' then coalesce(f.units, 0) else null end as fund_units,
    case when a.kind = 'mutual_fund' then coalesce(f.net_invested, 0)::bigint else null end as fund_net_invested,
    case when a.kind = 'mutual_fund' then coalesce(f.missing, 0)::int else null end as fund_missing_unit_values,
    case when a.kind = 'mutual_fund' then lv.fund_unit_value else null end as fund_last_unit_value,
    case when a.kind = 'mutual_fund' then lv.date else null end as fund_last_unit_value_date
  from public.accounts a
  left join public.cda_terms t on t.account_id = a.id
  left join public.accounts pa on pa.id = t.payout_account_id
  left join lateral (
    select
      sum(case when m.type = 'credit' then m.amount else -m.amount end) as returns_total,
      count(*) as payments_count
    from public.movements m
    where m.investment_account_id = a.id
  ) r on true
  left join lateral (
    select
      sum(
        case when m.type = 'credit' then m.amount else -m.amount end / m.fund_unit_value
      ) filter (where m.fund_unit_value is not null) as units,
      sum(case when m.type = 'credit' then m.amount else -m.amount end) as net_invested,
      count(*) filter (where m.fund_unit_value is null) as missing
    from public.movements m
    where m.account_id = a.id
      and m.investment_account_id is null
  ) f on true
  left join lateral (
    select m.fund_unit_value, m.date
    from public.movements m
    where m.account_id = a.id
      and m.fund_unit_value is not null
    order by m.date desc, m.created_at desc
    limit 1
  ) lv on true
  where a.user_id = (select auth.uid())
    and a.kind <> 'bank'
    and (p_account_id is null or a.id = p_account_id)
  order by a.name asc;
$function$;

GRANT EXECUTE ON FUNCTION "public"."get_investments_status"(uuid) TO PUBLIC, "anon", "authenticated", "postgres", "service_role";

