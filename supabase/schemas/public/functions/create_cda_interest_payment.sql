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

GRANT EXECUTE
  ON FUNCTION "public"."create_cda_interest_payment"(uuid, uuid, numeric, timestamp WITHOUT time zone, text)
  TO PUBLIC, "anon", "authenticated", "postgres", "service_role";
