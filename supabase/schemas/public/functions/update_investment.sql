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

GRANT EXECUTE
  ON FUNCTION "public"."update_investment"(uuid, text, text, text, numeric, numeric, date, date, text, uuid)
  TO PUBLIC, "anon", "authenticated", "postgres", "service_role";
