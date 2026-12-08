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

GRANT EXECUTE
  ON FUNCTION "public"."create_investment"(uuid, text, text, text, text, numeric, numeric, date, date, text, uuid, uuid)
  TO PUBLIC, "anon", "authenticated", "postgres", "service_role";
