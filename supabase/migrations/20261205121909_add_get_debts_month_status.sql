-- get_debts_month_status(p_month): resumen mensual de deudas (dashboard "Deudas del mes" y la
-- sección mensual de /protected/debts). Una fila por deuda relevante para el mes.
--
-- Calendario de vencimientos: due_k = first_due_date + k meses (siempre desde first_due_date,
-- nunca encadenado, igual que get_debts_status), con k < N = total_installments -
-- initial_paid_installments en cuotas y sin tope en servicios. El vencimiento k está "cubierto"
-- si k < payments_count (misma lógica que next_due_date).
--
-- - due_date / due_paid: el vencimiento que cae en el mes y si ya está cubierto.
-- - overdue_count: vencimientos sin cubrir anteriores al mes (la app solo los suma en el mes actual).
-- - month_paid_amount / month_payments_count: pagos con fecha dentro del mes (fin exclusivo).
--
-- Nada de esto se guarda: se calcula al leer a partir de los movimientos reales, por el mismo
-- motivo que get_debts_status. security invoker (por defecto) con search_path vacío.

CREATE OR REPLACE FUNCTION public.get_debts_month_status (
  p_month date
)
  RETURNS TABLE (
    debt_id                uuid,
    name                   text,
    kind                   text,
    amount_mode            text,
    amount                 numeric,
    movement_type_color    text,
    total_installments     integer,
    finished               boolean,
    due_date               date,
    due_installment_number integer,
    due_paid               boolean,
    overdue_count          integer,
    month_paid_amount      bigint,
    month_payments_count   bigint,
    next_due_date          date
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  with bounds as (
    select
      date_trunc('month', p_month)::date as m_start,
      (date_trunc('month', p_month) + interval '1 month')::date as m_end
  ),
  base as (
    select
      d.id,
      d.name,
      d.kind,
      d.amount_mode,
      d.amount,
      mt.color as movement_type_color,
      d.first_due_date,
      d.total_installments,
      d.initial_paid_installments,
      coalesce(s.payments_count, 0)::int as payments_count,
      coalesce(mp.month_paid_amount, 0)::bigint as month_paid_amount,
      coalesce(mp.month_payments_count, 0)::bigint as month_payments_count,
      (
        (extract(year from b.m_start)::int - extract(year from d.first_due_date)::int) * 12
        + (extract(month from b.m_start)::int - extract(month from d.first_due_date)::int)
      ) as k_m,
      case when d.kind = 'installments'
        then d.total_installments - d.initial_paid_installments
        else null
      end as n,
      (
        d.is_finished
        or (
          d.kind = 'installments'
          and (d.initial_paid_installments + coalesce(s.payments_count, 0)::int) >= d.total_installments
        )
      ) as finished
    from public.debts d
    cross join bounds b
    join public.movement_types mt on mt.id = d.movement_type_id
    left join lateral (
      select count(*) as payments_count
      from public.movements m
      join public.accounts a on a.id = m.account_id
      where m.debt_id = d.id
        and a.user_id = (select auth.uid())
        and m.transfer_id is null
    ) s on true
    left join lateral (
      select
        count(*) as month_payments_count,
        coalesce(sum(m.amount), 0) as month_paid_amount
      from public.movements m
      join public.accounts a on a.id = m.account_id
      where m.debt_id = d.id
        and a.user_id = (select auth.uid())
        and m.transfer_id is null
        and m.date >= b.m_start
        and m.date < b.m_end
    ) mp on true
    where d.user_id = (select auth.uid())
  ),
  computed as (
    select
      c.*,
      -- Una deuda finalizada a mano no tiene vencimiento pendiente en el mes (sí uno cubierto).
      (
        c.k_m >= 0
        and (c.n is null or c.k_m < c.n)
        and (not c.finished or c.k_m < c.payments_count)
      ) as has_due,
      case when c.finished
        then 0
        else greatest(coalesce(least(c.k_m, c.n), c.k_m) - c.payments_count, 0)
      end as overdue
    from base c
  )
  select
    c.id as debt_id,
    c.name,
    c.kind,
    c.amount_mode,
    c.amount,
    c.movement_type_color,
    c.total_installments,
    c.finished,
    case when c.has_due
      then (c.first_due_date + make_interval(months => c.k_m))::date
      else null
    end as due_date,
    case when c.has_due and c.kind = 'installments'
      then c.initial_paid_installments + c.k_m + 1
      else null
    end as due_installment_number,
    (c.has_due and c.k_m < c.payments_count) as due_paid,
    c.overdue::int as overdue_count,
    c.month_paid_amount,
    c.month_payments_count,
    case when c.finished
      then null
      else (c.first_due_date + make_interval(months => c.payments_count))::date
    end as next_due_date
  from computed c
  where c.month_payments_count > 0
    or c.has_due
    or c.overdue > 0
  order by
    ((c.has_due and c.k_m >= c.payments_count) or c.overdue > 0) desc,
    case when c.has_due
      then (c.first_due_date + make_interval(months => c.k_m))::date
      else null
    end asc nulls last,
    c.name asc;
$function$;

GRANT EXECUTE ON FUNCTION "public"."get_debts_month_status"(date) TO PUBLIC, "anon", "authenticated", "postgres", "service_role";
