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
