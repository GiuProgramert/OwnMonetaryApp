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
