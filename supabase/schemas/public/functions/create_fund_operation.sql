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

GRANT EXECUTE
  ON FUNCTION "public"."create_fund_operation"(uuid, uuid, text, numeric, numeric, timestamp WITHOUT time zone, text)
  TO PUBLIC, "anon", "authenticated", "postgres", "service_role";
