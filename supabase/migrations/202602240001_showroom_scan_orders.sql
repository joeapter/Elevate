-- Showroom scan order system (additive)
-- Assumes existing tables `public.items` and (preferably) `public.rental_reservations`.

create extension if not exists pgcrypto;

-- Add barcode support to existing items table for showroom scanning.
alter table if exists public.items
  add column if not exists barcode text;

create unique index if not exists items_barcode_unique_idx
  on public.items (barcode)
  where barcode is not null and btrim(barcode) <> '';

-- Ensure there is a reservations table to reuse for both rental and showroom holds.
do $$
begin
  if to_regclass('public.rental_reservations') is null then
    create table public.rental_reservations (
      id uuid primary key default gen_random_uuid(),
      item_id uuid not null references public.items(id) on delete cascade,
      event_start date not null,
      event_end date not null,
      qty_reserved integer not null check (qty_reserved > 0),
      created_at timestamptz not null default now(),
      source_type text,
      source_id uuid,
      check (event_end >= event_start)
    );
  else
    alter table public.rental_reservations
      add column if not exists source_type text,
      add column if not exists source_id uuid;
  end if;
end $$;

create index if not exists rental_reservations_item_dates_idx
  on public.rental_reservations (item_id, event_start, event_end);

create index if not exists rental_reservations_source_idx
  on public.rental_reservations (source_type, source_id)
  where source_type is not null and source_id is not null;

-- Source type check (idempotent-safe via pg_constraint check).
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'rental_reservations_source_type_check'
      and conrelid = 'public.rental_reservations'::regclass
  ) then
    alter table public.rental_reservations
      add constraint rental_reservations_source_type_check
      check (source_type is null or source_type in ('rental', 'showroom'));
  end if;
end $$;

create table if not exists public.showroom_order_sessions (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'expired', 'canceled')),
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  event_date date not null,
  pdf_storage_path text,
  pdf_public_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  canceled_at timestamptz
);

create index if not exists showroom_order_sessions_event_date_idx
  on public.showroom_order_sessions (event_date);

create index if not exists showroom_order_sessions_status_idx
  on public.showroom_order_sessions (status);

create index if not exists showroom_order_sessions_created_at_idx
  on public.showroom_order_sessions (created_at desc);

create table if not exists public.showroom_order_items (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.showroom_order_sessions(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete restrict,
  qty integer not null check (qty > 0),
  created_at timestamptz not null default now(),
  unique (session_id, item_id)
);

create index if not exists showroom_order_items_session_idx
  on public.showroom_order_items (session_id);

create index if not exists showroom_order_items_item_idx
  on public.showroom_order_items (item_id);

-- Updated-at housekeeping
create or replace function public.showroom_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_showroom_sessions_updated_at on public.showroom_order_sessions;
create trigger trg_showroom_sessions_updated_at
before update on public.showroom_order_sessions
for each row
execute function public.showroom_set_updated_at();

create or replace function public.showroom_touch_session_from_items()
returns trigger
language plpgsql
as $$
declare
  v_session_id uuid;
begin
  if tg_op = 'DELETE' then
    v_session_id := old.session_id;
  else
    v_session_id := new.session_id;
  end if;

  update public.showroom_order_sessions
    set updated_at = now()
    where id = v_session_id;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_showroom_items_touch_session_ins on public.showroom_order_items;
create trigger trg_showroom_items_touch_session_ins
after insert on public.showroom_order_items
for each row execute function public.showroom_touch_session_from_items();

drop trigger if exists trg_showroom_items_touch_session_upd on public.showroom_order_items;
create trigger trg_showroom_items_touch_session_upd
after update on public.showroom_order_items
for each row execute function public.showroom_touch_session_from_items();

drop trigger if exists trg_showroom_items_touch_session_del on public.showroom_order_items;
create trigger trg_showroom_items_touch_session_del
after delete on public.showroom_order_items
for each row execute function public.showroom_touch_session_from_items();

-- Helper to avoid leaking table access to anon clients; admin checks use profiles.role.
create or replace function public.showroom_current_user_is_admin()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_is_admin boolean := false;
begin
  if auth.uid() is null then
    return false;
  end if;

  -- Some environments don't have a `profiles` table yet.
  if to_regclass('public.profiles') is null then
    return false;
  end if;

  begin
    execute $q$
      select exists (
        select 1
        from public.profiles p
        where p.id = auth.uid()
          and p.role = 'admin'
      )
    $q$
    into v_is_admin;
  exception
    when undefined_table then
      return false;
    when undefined_column then
      return false;
  end;

  return coalesce(v_is_admin, false);
end;
$$;

create or replace function public.showroom_make_token()
returns text
language sql
volatile
set search_path = public
as $$
  -- 32-char hex token without hyphens; avoids pgcrypto gen_random_bytes dependency.
  select replace(gen_random_uuid()::text, '-', '');
$$;

create or replace function public.get_item_availability_for_date(
  p_item_code text,
  p_event_date date
)
returns table (
  item_id uuid,
  item_name text,
  item_code text,
  image_url text,
  total_qty integer,
  reserved_qty integer,
  available_qty integer,
  event_date date
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.items%rowtype;
  v_reserved integer := 0;
  v_total integer := 0;
begin
  if p_item_code is null or btrim(p_item_code) = '' or p_event_date is null then
    raise exception 'VALIDATION_ERROR' using detail = 'item_code and event_date are required';
  end if;

  select i.*
    into v_item
  from public.items i
  where i.id::text = btrim(p_item_code)
     or coalesce(i.barcode, '') = btrim(p_item_code)
     or coalesce(i.slug, '') = btrim(p_item_code)
  order by case when coalesce(i.barcode, '') = btrim(p_item_code) then 0 else 1 end
  limit 1;

  if v_item.id is null then
    raise exception 'ITEM_NOT_FOUND' using detail = 'No item matched provided code';
  end if;

  v_total := greatest(coalesce(v_item.quantity, 0), 0);

  select coalesce(sum(rr.qty_reserved), 0)::integer
    into v_reserved
  from public.rental_reservations rr
  where rr.item_id = v_item.id
    and p_event_date between rr.event_start::date and rr.event_end::date;

  return query
  select
    v_item.id,
    coalesce(v_item.name, 'Unknown Item')::text,
    coalesce(nullif(btrim(v_item.barcode), ''), nullif(btrim(v_item.slug), ''), v_item.id::text)::text,
    v_item.image_url,
    v_total,
    v_reserved,
    greatest(v_total - v_reserved, 0),
    p_event_date;
end;
$$;

create or replace function public.showroom_session_create(
  p_name text,
  p_phone text,
  p_email text,
  p_event_date date
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.showroom_order_sessions%rowtype;
  v_token text;
  v_attempts integer := 0;
begin
  if p_event_date is null then
    raise exception 'VALIDATION_ERROR' using detail = 'event_date is required';
  end if;

  if p_event_date < current_date then
    raise exception 'VALIDATION_ERROR' using detail = 'event_date cannot be in the past';
  end if;

  if p_name is null or btrim(p_name) = '' then
    raise exception 'VALIDATION_ERROR' using detail = 'customer_name is required';
  end if;

  if p_phone is null or btrim(p_phone) = '' then
    raise exception 'VALIDATION_ERROR' using detail = 'customer_phone is required';
  end if;

  loop
    v_attempts := v_attempts + 1;
    if v_attempts > 5 then
      raise exception 'VALIDATION_ERROR' using detail = 'failed to generate session token';
    end if;

    v_token := public.showroom_make_token();

    begin
      insert into public.showroom_order_sessions (
        token,
        status,
        customer_name,
        customer_phone,
        customer_email,
        event_date
      ) values (
        v_token,
        'draft',
        btrim(p_name),
        btrim(p_phone),
        nullif(btrim(coalesce(p_email, '')), ''),
        p_event_date
      )
      returning * into v_session;
      exit;
    exception when unique_violation then
      -- retry token generation
      null;
    end;
  end loop;

  return jsonb_build_object(
    'session_id', v_session.id,
    'token', v_session.token,
    'status', v_session.status,
    'event_date', v_session.event_date
  );
end;
$$;

create or replace function public.showroom_session_get(
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.showroom_order_sessions%rowtype;
  v_items jsonb := '[]'::jsonb;
begin
  if p_token is null or btrim(p_token) = '' then
    raise exception 'VALIDATION_ERROR' using detail = 'token is required';
  end if;

  select *
    into v_session
  from public.showroom_order_sessions
  where token = btrim(p_token)
  limit 1;

  if v_session.id is null then
    raise exception 'VALIDATION_ERROR' using detail = 'invalid session token';
  end if;

  if v_session.status = 'draft' and v_session.event_date < current_date then
    update public.showroom_order_sessions
      set status = 'expired'
      where id = v_session.id
        and status = 'draft';
    select * into v_session from public.showroom_order_sessions where id = v_session.id;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', soi.id,
        'item_id', soi.item_id,
        'qty', soi.qty,
        'item_name', i.name,
        'item_code', coalesce(nullif(btrim(i.barcode), ''), nullif(btrim(i.slug), ''), i.id::text),
        'image_url', i.image_url,
        'total_qty', coalesce(i.quantity, 0)
      )
      order by i.name asc nulls last, soi.created_at asc
    ),
    '[]'::jsonb
  )
  into v_items
  from public.showroom_order_items soi
  join public.items i on i.id = soi.item_id
  where soi.session_id = v_session.id;

  return jsonb_build_object(
    'id', v_session.id,
    'token', v_session.token,
    'status', v_session.status,
    'customer_name', v_session.customer_name,
    'customer_phone', v_session.customer_phone,
    'customer_email', v_session.customer_email,
    'event_date', v_session.event_date,
    'created_at', v_session.created_at,
    'updated_at', v_session.updated_at,
    'submitted_at', v_session.submitted_at,
    'canceled_at', v_session.canceled_at,
    'pdf_public_url', v_session.pdf_public_url,
    'items', v_items,
    'item_count', coalesce(jsonb_array_length(v_items), 0),
    'total_units', coalesce((select sum((x->>'qty')::int) from jsonb_array_elements(v_items) x), 0)
  );
end;
$$;

create or replace function public.showroom_session_add_item(
  p_token text,
  p_item_code text,
  p_qty integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.showroom_order_sessions%rowtype;
  v_availability record;
  v_existing_qty integer := 0;
  v_target_qty integer := 0;
begin
  if p_qty is null or p_qty <= 0 then
    raise exception 'VALIDATION_ERROR' using detail = 'qty must be >= 1';
  end if;

  select *
    into v_session
  from public.showroom_order_sessions
  where token = btrim(coalesce(p_token, ''))
  for update;

  if v_session.id is null then
    raise exception 'VALIDATION_ERROR' using detail = 'invalid session token';
  end if;

  if v_session.status <> 'draft' then
    if v_session.status = 'expired' then
      raise exception 'SESSION_EXPIRED' using detail = 'session expired';
    end if;
    raise exception 'SESSION_EXPIRED' using detail = format('session not editable: %s', v_session.status);
  end if;

  if v_session.event_date < current_date then
    update public.showroom_order_sessions set status = 'expired' where id = v_session.id;
    raise exception 'SESSION_EXPIRED' using detail = 'session expired';
  end if;

  select *
    into v_availability
  from public.get_item_availability_for_date(p_item_code, v_session.event_date);

  select coalesce(soi.qty, 0)
    into v_existing_qty
  from public.showroom_order_items soi
  where soi.session_id = v_session.id
    and soi.item_id = v_availability.item_id;

  v_target_qty := v_existing_qty + p_qty;

  if v_availability.available_qty <= 0 then
    raise exception 'UNAVAILABLE' using detail = 'item is unavailable for selected date';
  end if;

  if v_target_qty > v_availability.available_qty then
    raise exception 'INSUFFICIENT_QTY'
      using detail = format('requested=%s available=%s', v_target_qty, v_availability.available_qty);
  end if;

  insert into public.showroom_order_items (session_id, item_id, qty)
  values (v_session.id, v_availability.item_id, p_qty)
  on conflict (session_id, item_id)
  do update set qty = public.showroom_order_items.qty + excluded.qty;

  return public.showroom_session_get(v_session.token);
end;
$$;

create or replace function public.showroom_session_set_item_qty(
  p_token text,
  p_item_id uuid,
  p_qty integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.showroom_order_sessions%rowtype;
  v_item public.items%rowtype;
  v_reserved integer := 0;
  v_available integer := 0;
begin
  if p_item_id is null or p_qty is null or p_qty < 0 then
    raise exception 'VALIDATION_ERROR' using detail = 'item_id and qty>=0 are required';
  end if;

  select *
    into v_session
  from public.showroom_order_sessions
  where token = btrim(coalesce(p_token, ''))
  for update;

  if v_session.id is null then
    raise exception 'VALIDATION_ERROR' using detail = 'invalid session token';
  end if;

  if v_session.status <> 'draft' or v_session.event_date < current_date then
    if v_session.status = 'draft' and v_session.event_date < current_date then
      update public.showroom_order_sessions set status = 'expired' where id = v_session.id;
    end if;
    raise exception 'SESSION_EXPIRED' using detail = 'session is not editable';
  end if;

  if not exists (
    select 1 from public.showroom_order_items soi where soi.session_id = v_session.id and soi.item_id = p_item_id
  ) then
    raise exception 'ITEM_NOT_FOUND' using detail = 'item not in session';
  end if;

  if p_qty = 0 then
    delete from public.showroom_order_items
    where session_id = v_session.id and item_id = p_item_id;

    return public.showroom_session_get(v_session.token);
  end if;

  select * into v_item from public.items where id = p_item_id;
  if v_item.id is null then
    raise exception 'ITEM_NOT_FOUND' using detail = 'item missing';
  end if;

  select coalesce(sum(rr.qty_reserved), 0)::integer
    into v_reserved
  from public.rental_reservations rr
  where rr.item_id = p_item_id
    and v_session.event_date between rr.event_start::date and rr.event_end::date;

  v_available := greatest(coalesce(v_item.quantity, 0) - v_reserved, 0);

  if v_available <= 0 then
    raise exception 'UNAVAILABLE' using detail = 'item unavailable';
  end if;

  if p_qty > v_available then
    raise exception 'INSUFFICIENT_QTY'
      using detail = format('requested=%s available=%s', p_qty, v_available);
  end if;

  update public.showroom_order_items
    set qty = p_qty
  where session_id = v_session.id and item_id = p_item_id;

  return public.showroom_session_get(v_session.token);
end;
$$;

create or replace function public.showroom_session_submit(
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.showroom_order_sessions%rowtype;
  v_line record;
  v_item public.items%rowtype;
  v_reserved integer;
  v_total integer;
  v_result jsonb;
begin
  select *
    into v_session
  from public.showroom_order_sessions
  where token = btrim(coalesce(p_token, ''))
  for update;

  if v_session.id is null then
    raise exception 'VALIDATION_ERROR' using detail = 'invalid session token';
  end if;

  if v_session.status <> 'draft' then
    if v_session.status = 'expired' then
      raise exception 'SESSION_EXPIRED' using detail = 'session expired';
    end if;
    if v_session.status = 'submitted' then
      return public.showroom_session_get(v_session.token);
    end if;
    raise exception 'SESSION_EXPIRED' using detail = format('session not submittable: %s', v_session.status);
  end if;

  if v_session.event_date < current_date then
    update public.showroom_order_sessions set status = 'expired' where id = v_session.id;
    raise exception 'SESSION_EXPIRED' using detail = 'session expired';
  end if;

  if not exists (
    select 1 from public.showroom_order_items soi where soi.session_id = v_session.id
  ) then
    raise exception 'VALIDATION_ERROR' using detail = 'cannot submit empty order';
  end if;

  -- Lock inventory rows in deterministic order to avoid deadlocks between concurrent submits.
  for v_line in
    select soi.item_id, soi.qty
    from public.showroom_order_items soi
    where soi.session_id = v_session.id
    order by soi.item_id
  loop
    select *
      into v_item
    from public.items i
    where i.id = v_line.item_id
    for update;

    if v_item.id is null then
      raise exception 'ITEM_NOT_FOUND' using detail = format('item %s no longer exists', v_line.item_id);
    end if;

    v_total := greatest(coalesce(v_item.quantity, 0), 0);

    select coalesce(sum(rr.qty_reserved), 0)::integer
      into v_reserved
    from public.rental_reservations rr
    where rr.item_id = v_item.id
      and v_session.event_date between rr.event_start::date and rr.event_end::date;

    if (v_total - v_reserved) <= 0 then
      raise exception 'UNAVAILABLE' using detail = format('item %s unavailable', v_item.id);
    end if;

    if v_line.qty > (v_total - v_reserved) then
      raise exception 'INSUFFICIENT_QTY'
        using detail = format('item %s requested=%s available=%s', v_item.id, v_line.qty, greatest(v_total - v_reserved, 0));
    end if;
  end loop;

  -- Reserve inventory for showroom order.
  insert into public.rental_reservations (
    item_id,
    event_start,
    event_end,
    qty_reserved,
    source_type,
    source_id
  )
  select
    soi.item_id,
    v_session.event_date,
    v_session.event_date,
    soi.qty,
    'showroom',
    v_session.id
  from public.showroom_order_items soi
  where soi.session_id = v_session.id;

  update public.showroom_order_sessions
    set status = 'submitted',
        submitted_at = coalesce(submitted_at, now())
  where id = v_session.id;

  v_result := public.showroom_session_get(v_session.token);

  return jsonb_set(
    v_result,
    '{order_reference}',
    to_jsonb(substr(replace(v_session.id::text, '-', ''), 1, 12)),
    true
  );
end;
$$;

create or replace function public.showroom_session_cancel(
  p_session_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.showroom_order_sessions%rowtype;
  v_deleted_count integer := 0;
begin
  if p_session_id is null then
    raise exception 'VALIDATION_ERROR' using detail = 'session_id is required';
  end if;

  if not public.showroom_current_user_is_admin() then
    raise exception 'VALIDATION_ERROR' using detail = 'admin privileges required';
  end if;

  select *
    into v_session
  from public.showroom_order_sessions
  where id = p_session_id
  for update;

  if v_session.id is null then
    raise exception 'VALIDATION_ERROR' using detail = 'session not found';
  end if;

  delete from public.rental_reservations rr
  where rr.source_type = 'showroom'
    and rr.source_id = p_session_id;

  get diagnostics v_deleted_count = row_count;

  update public.showroom_order_sessions
    set status = 'canceled',
        canceled_at = now()
  where id = p_session_id
    and status <> 'canceled';

  return jsonb_build_object(
    'session_id', p_session_id,
    'released_reservation_rows', v_deleted_count,
    'status', 'canceled'
  );
end;
$$;

-- RLS: keep customer access RPC-only; admin read access via profiles.role = 'admin'.
alter table public.showroom_order_sessions enable row level security;
alter table public.showroom_order_items enable row level security;

-- Table privileges (RLS still applies).
revoke all on public.showroom_order_sessions from anon, authenticated;
revoke all on public.showroom_order_items from anon, authenticated;

grant select on public.showroom_order_sessions to authenticated;
grant select on public.showroom_order_items to authenticated;

create policy showroom_order_sessions_admin_select
on public.showroom_order_sessions
for select
to authenticated
using (public.showroom_current_user_is_admin());

create policy showroom_order_sessions_admin_update
on public.showroom_order_sessions
for update
to authenticated
using (public.showroom_current_user_is_admin())
with check (public.showroom_current_user_is_admin());

create policy showroom_order_items_admin_select
on public.showroom_order_items
for select
to authenticated
using (public.showroom_current_user_is_admin());

-- Optional admin visibility into showroom-created reservations via existing table (if RLS exists there).
do $$
begin
  if to_regclass('public.rental_reservations') is not null then
    if exists (
      select 1
      from pg_class
      where oid = 'public.rental_reservations'::regclass
        and relrowsecurity
    ) then
      begin
        create policy rental_reservations_admin_select_showroom
        on public.rental_reservations
        for select
        to authenticated
        using (public.showroom_current_user_is_admin());
      exception when duplicate_object then
        null;
      end;
    end if;
  end if;
end $$;

-- RPC execute permissions
revoke all on function public.get_item_availability_for_date(text, date) from public;
revoke all on function public.showroom_session_create(text, text, text, date) from public;
revoke all on function public.showroom_session_get(text) from public;
revoke all on function public.showroom_session_add_item(text, text, integer) from public;
revoke all on function public.showroom_session_set_item_qty(text, uuid, integer) from public;
revoke all on function public.showroom_session_submit(text) from public;
revoke all on function public.showroom_session_cancel(uuid) from public;
revoke all on function public.showroom_current_user_is_admin() from public;
revoke all on function public.showroom_make_token() from public;

grant execute on function public.get_item_availability_for_date(text, date) to anon, authenticated;
grant execute on function public.showroom_session_create(text, text, text, date) to anon, authenticated;
grant execute on function public.showroom_session_get(text) to anon, authenticated;
grant execute on function public.showroom_session_add_item(text, text, integer) to anon, authenticated;
grant execute on function public.showroom_session_set_item_qty(text, uuid, integer) to anon, authenticated;
grant execute on function public.showroom_session_submit(text) to anon, authenticated;
grant execute on function public.showroom_session_cancel(uuid) to authenticated;
