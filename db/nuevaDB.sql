-- =====================================================================
--  IGLESIA / DEPARTAMENTO DNI  ·  Esquema completo
--  PostgreSQL 17.6 (Supabase)  ·  Ejecutar en el SQL Editor
--  Idempotente-ish: si ya tienes tablas viejas, ver bloque RESET (abajo)
-- =====================================================================

/* ---------------------------------------------------------------------
-- RESET OPCIONAL (¡borra datos!). Descomenta solo si vas a empezar limpio.
drop schema public cascade;
create schema public;
grant usage on schema public to postgres, anon, authenticated, service_role;
delete from storage.objects;
--------------------------------------------------------------------- */

-- =====================================================
-- 0. EXTENSIONES
-- =====================================================
create extension if not exists pgcrypto with schema extensions;
-- gen_random_uuid() (mejor que uuid-ossp)
create extension if not exists citext;
-- emails case-insensitive

-- =====================================================
-- 1. ENUMS
-- =====================================================
do $$ begin
  create type public.user_role         as enum ('admin','pastor','tesorero','maestro','asistente');

create type public.attendance_status as enum ('presente','ausente','tardanza','justificado');

create type public.transaction_type  as enum ('ingreso','egreso');

create type public.gender_type       as enum ('masculino','femenino');

create type public.class_role        as enum ('titular','asistente');

create type public.enrollment_status as enum ('activo','retirado','graduado');

create type public.payment_method    as enum ('efectivo','yape','plin','transferencia','deposito','otro');

-- REQ 3.3: doble control de ofrendas (NULL = transacción general)
create type public.offering_status   as enum ('pendiente','validada','rechazada');

exception when duplicate_object then null;

end $$;

-- =====================================================
-- 2. UTILIDAD: updated_at automático
-- =====================================================
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

-- =====================================================
-- 3. PROFILES  (extiende auth.users, NO guarda contraseñas)
-- =====================================================
create table public.profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    full_name text not null check (length(btrim(full_name)) >= 2),
    email citext,
    phone text,
    role public.user_role not null default 'maestro',
    photo_url text,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index on public.profiles (role) where is_active;

create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- REQ 1.1: debe existir SIEMPRE al menos un administrador activo.
-- Impide desactivar/demoter/eliminar al último admin activo.
create or replace function public.prevent_last_admin()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_admins int;
begin
  if tg_op = 'DELETE' then
    if old.role = 'admin' and old.is_active then
      select count(*) into v_admins from public.profiles where role = 'admin' and is_active;
      if v_admins <= 1 then
        raise exception 'No se puede eliminar al último administrador activo';
      end if;
    end if;
    return old;
  else
    if old.role = 'admin' and old.is_active
       and (new.role is distinct from 'admin' or not new.is_active) then
      select count(*) into v_admins from public.profiles where role = 'admin' and is_active;
      if v_admins <= 1 then
        raise exception 'Debe existir al menos un administrador activo';
      end if;
    end if;
    return new;
  end if;
end $$;

drop trigger if exists trg_guard_last_admin on public.profiles;

create trigger trg_guard_last_admin
before update or delete on public.profiles
for each row execute function public.prevent_last_admin();

-- REQ 1.3: ningún usuario puede desactivar su propia cuenta.
create or replace function public.prevent_self_deactivation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid () = old.id and old.is_active and not new.is_active then
    raise exception 'No puedes desactivar tu propia cuenta';
  end if;
  return new;
end $$;

drop trigger if exists trg_prevent_self_deactivation on public.profiles;

create trigger trg_prevent_self_deactivation
before update on public.profiles
for each row execute function public.prevent_self_deactivation();

-- Crea el profile automáticamente al registrarse en Auth.
-- El PRIMER usuario del sistema queda admin; nadie más puede auto-asignarse admin.
-- El rol SOLO se respeta si la cuenta fue creada por el RPC admin_create_user
-- (marcador admin_created en raw_app_meta_data). Cualquier registro público
-- (signUp desde el cliente) queda SIEMPRE como 'maestro': evita escalar a
-- tesorero/pastor auto-registrándose.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_role public.user_role; v_first boolean;
begin
  select not exists (select 1 from public.profiles) into v_first;
  if v_first then
    v_role := 'admin';
  elsif coalesce(new.raw_app_meta_data->>'admin_created', 'false') = 'true' then
    begin
      v_role := coalesce((new.raw_user_meta_data->>'role')::public.user_role, 'maestro');
    exception when others then v_role := 'maestro';
    end;
  else
    v_role := 'maestro';
  end if;

  insert into public.profiles (id, full_name, email, role, photo_url)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data->>'full_name'),''), split_part(new.email,'@',1)),
    new.email, v_role, new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Mantiene el email sincronizado si el usuario lo cambia en Auth
create or replace function public.handle_user_email_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end $$;

drop trigger if exists on_auth_user_email_updated on auth.users;

create trigger on_auth_user_email_updated after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- =====================================================
-- 3.5 RPC: aprovisionamiento de cuentas SOLO por admin (security definer)
-- La creación se ejecuta en el servidor: el cliente nunca toca auth.users
-- ni necesita la service key. Marca admin_created para que handle_new_user
-- respete el rol pedido. Cualquier signUp público queda como 'maestro'.
-- =====================================================
create or replace function public.admin_create_user(
  p_email text,
  p_password text,
  p_full_name text,
  p_role public.user_role default 'maestro'
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  -- Solo un admin activo puede crear cuentas
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active
  ) then
    raise exception 'Solo el administrador puede crear usuarios';
  end if;

  if length(btrim(p_email)) < 3 then
    raise exception 'El correo es inválido';
  end if;
  if length(p_password) < 6 then
    raise exception 'La contraseña debe tener al menos 6 caracteres';
  end if;

  insert into auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    confirmation_token,
    email_change,
    email_change_token_new,
    email_change_token_current,
    recovery_token,
    created_at,
    updated_at
  ) values (
    '00000000-0000-0000-0000-000000000000',
    gen_random_uuid(),
    'authenticated',
    'authenticated',
    lower(btrim(p_email)),
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(),
    jsonb_build_object(
      'provider', 'email',
      'providers', array['email'],
      'admin_created', 'true'
    ),
    jsonb_build_object(
      'full_name', btrim(p_full_name),
      'role', p_role
    ),
    '',
    '',
    '',
    '',
    '',
    now(),
    now()
  )
  returning id into v_id;

  -- GoTrue solo permite login email+password si existe la identidad
  -- correspondiente (provider='email') en auth.identities.
  insert into auth.identities (
    provider_id,
    user_id,
    identity_data,
    provider,
    last_sign_in_at,
    created_at,
    updated_at
  ) values (
    v_id::text,
    v_id,
    jsonb_build_object('sub', v_id::text, 'email', lower(btrim(p_email))),
    'email',
    now(),
    now(),
    now()
  );

  return v_id;
end $$;

revoke all on function public.admin_create_user from anon;

grant execute on function public.admin_create_user to authenticated;

-- REQ 1.3: el admin edita el nombre y activa/desactiva cuentas. La seguridad
-- la garantizan los triggers prevent_self_deactivation (no auto-desactivarse)
-- y prevent_last_admin (≥1 admin activo). Al desactivar, el usuario pierde la
-- sesión al refrescar su perfil (AuthContext) y my_role() deja de devolverlo.
create or replace function public.admin_update_user(
  p_user_id uuid,
  p_full_name text default null,
  p_is_active boolean default null
) returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles;
begin
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active
  ) then
    raise exception 'Solo el administrador puede gestionar cuentas';
  end if;

  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'El usuario no existe';
  end if;

  update public.profiles
  set full_name = coalesce(nullif(btrim(p_full_name), ''), full_name),
      is_active = coalesce(p_is_active, is_active),
      updated_at = now()
  where id = p_user_id
  returning * into v_profile;

  return v_profile;
end $$;

revoke all on function public.admin_update_user from anon;

grant execute on function public.admin_update_user to authenticated;

-- =====================================================
-- 3b. APROVISIONAMIENTO DE PERIODO ACTIVO
--     REQ 2.1: solo existe UN periodo activo; al activar uno nuevo,
--     el anterior pasa a cerrado automáticamente (mismo RPC = atómico).
-- =====================================================
create or replace function public.admin_create_period(
  p_name text,
  p_start_date date,
  p_end_date date
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active
  ) then
    raise exception 'Solo el administrador puede gestionar periodos lectivos';
  end if;

  if length(btrim(p_name)) < 2 then
    raise exception 'El nombre del periodo es obligatorio';
  end if;

  if p_end_date < p_start_date then
    raise exception 'La fecha de fin no puede ser anterior al inicio';
  end if;

  -- Cierra el periodo activo anterior (REQ 2.1: único activo a la vez)
  update public.academic_periods
  set is_active = false
  where is_active;

  insert into public.academic_periods (name, start_date, end_date, is_active)
  values (btrim(p_name), p_start_date, p_end_date, true)
  returning id into v_id;

  return v_id;
end $$;

revoke all on function public.admin_create_period from anon;

grant
execute on function public.admin_create_period to authenticated;

-- =====================================================
-- 4. HELPERS DE AUTORIZACIÓN (security definer = sin recursión en RLS)
-- =====================================================
create or replace function public.my_role()
returns public.user_role language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.id = auth.uid() and p.is_active;
$$;

create or replace function public.has_role(roles public.user_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() = any (roles), false);
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_role(array['admin']::public.user_role[]);
$$;

create or replace function public.is_class_staff(p_class_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  return exists (select 1 from public.class_staff cs
                 where cs.class_id = p_class_id and cs.user_id = auth.uid());
end;
$$;

-- REQ 1.2: permisos por asignación. El titular siempre tiene todos; el
-- ayudante solo los que tenga activos en su fila de class_staff.
create or replace function public.class_staff_permission(p_class_id uuid, p_perm text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  return exists (
    select 1 from public.class_staff cs
    where cs.class_id = p_class_id and cs.user_id = auth.uid()
      and (
        cs.role_in_class = 'titular'
        or (p_perm = 'registrar' and cs.puede_registrar)
        or (p_perm = 'matriculas' and cs.puede_gestionar_matriculas)
        or (p_perm = 'dinero' and cs.puede_gestionar_dinero)
      )
  );
end;
$$;

create or replace function public.is_session_staff(p_session_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  return exists (select 1
                 from public.class_sessions s
                 join public.class_staff cs on cs.class_id = s.class_id
                 where s.id = p_session_id and cs.user_id = auth.uid());
end;
$$;

-- Igual que class_staff_permission pero por sesión (para policies de
-- asistencia/ofrenda que solo conocen session_id).
create or replace function public.session_staff_permission(p_session_id uuid, p_perm text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  return exists (
    select 1
    from public.class_sessions s
    join public.class_staff cs on cs.class_id = s.class_id
    where s.id = p_session_id and cs.user_id = auth.uid()
      and (
        cs.role_in_class = 'titular'
        or (p_perm = 'registrar' and cs.puede_registrar)
        or (p_perm = 'matriculas' and cs.puede_gestionar_matriculas)
        or (p_perm = 'dinero' and cs.puede_gestionar_dinero)
      )
  );
end;
$$;

create or replace function public.can_view_student(p_student_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  return public.has_role(array['admin','pastor']::public.user_role[])
      or exists (select 1 from public.students s
                 where s.id = p_student_id and s.created_by = auth.uid())
      or exists (select 1 from public.enrollments e
                 join public.class_staff cs on cs.class_id = e.class_id
                 where e.student_id = p_student_id and cs.user_id = auth.uid());
end;
$$;

-- =====================================================
-- 5. APODERADOS / ALUMNOS
-- =====================================================
create table public.guardians (
    id uuid primary key default gen_random_uuid (),
    full_name text not null check (length(btrim(full_name)) >= 2),
    phone text,
    email citext,
    address text,
    photo_url text,
    notes text,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create trigger trg_guardians_updated before update on public.guardians
  for each row execute function public.set_updated_at();

create table public.students (
    id uuid primary key default gen_random_uuid (),
    full_name text not null check (length(btrim(full_name)) >= 2),
    birth_date date not null check (
        birth_date > date '1900-01-01'
        and birth_date <= current_date
    ),
    gender public.gender_type not null,
    document_number citext unique, -- DNI (opcional pero único)
    phone text,
    email citext,
    allergies text,
    notes text,
    photo_url text,
    is_active boolean not null default true,
    created_by uuid default auth.uid () references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
-- Evita duplicar al mismo niño
create unique index students_unique_person on public.students (lower(full_name), birth_date);

create index students_active_idx on public.students (is_active);

create trigger trg_students_updated before update on public.students
  for each row execute function public.set_updated_at();

create table public.student_guardians (
    student_id uuid not null references public.students (id) on delete cascade,
    guardian_id uuid not null references public.guardians (id) on delete cascade,
    relationship text not null default 'Apoderado',
    is_primary boolean not null default false,
    primary key (student_id, guardian_id)
);

create index on public.student_guardians (guardian_id);
-- Un solo apoderado principal por alumno
create unique index one_primary_guardian on public.student_guardians (student_id)
where
    is_primary;

-- =====================================================
-- 6. PERIODOS · CLASES · STAFF · MATRÍCULA
-- =====================================================
create table public.academic_periods (
    id uuid primary key default gen_random_uuid (),
    name text not null unique,
    start_date date not null,
    end_date date not null,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    constraint period_dates_ok check (end_date >= start_date)
);
-- Solo un periodo activo a la vez
create unique index only_one_active_period on public.academic_periods (is_active)
where
    is_active;

create table public.classes (
    id uuid primary key default gen_random_uuid (),
    period_id uuid not null references public.academic_periods (id) on delete restrict,
    name text not null,
    description text,
    min_age smallint check (min_age >= 0),
    max_age smallint check (max_age >= 0),
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (period_id, name),
    constraint age_range_ok check (
        max_age is null
        or min_age is null
        or max_age >= min_age
    )
);

create trigger trg_classes_updated before update on public.classes
  for each row execute function public.set_updated_at();

-- Maestros/ayudantes por clase (reemplaza main_teacher_id / assistant_id)
create table public.class_staff (
    class_id uuid not null references public.classes (id) on delete cascade,
    user_id uuid not null references public.profiles (id) on delete cascade,
    role_in_class public.class_role not null default 'asistente',
    -- REQ 1.2: permisos por asignación (el titular siempre los tiene todos).
    -- El ayudante solo puede registrar/tomar asistencia por defecto; matrículas
    -- y dinero se le asignan explícitamente.
    puede_registrar boolean not null default true,
    puede_gestionar_matriculas boolean not null default false,
    puede_gestionar_dinero boolean not null default false,
    assigned_at timestamptz not null default now(),
    primary key (class_id, user_id)
);

create index on public.class_staff (user_id);

create unique index one_main_teacher_per_class on public.class_staff (class_id)
where
    role_in_class = 'titular';

create table public.enrollments (
    id uuid primary key default gen_random_uuid (),
    -- REQ 2.2: una clase con matrículas NO se elimina (solo se desactiva)
    class_id uuid not null references public.classes (id) on delete restrict,
    student_id uuid not null references public.students (id) on delete cascade,
    status public.enrollment_status not null default 'activo',
    enrolled_at timestamptz not null default now(),
    ended_at timestamptz,
    -- REQ 2.3: matrícula permitida fuera del rango de edad SOLO con excepción
    -- explícita del responsable (ver validate_enrollment_age).
    excepcion_edad boolean not null default false,
    -- Motivo opcional y libre de la excepción de edad (p. ej. discapacidad
    -- intelectual); queda registrado en la matrícula y en audit_log.
    motivo_excepcion text,
    unique (class_id, student_id)
);

create index on public.enrollments (student_id);

create index on public.enrollments (class_id)
where
    status = 'activo';

-- REQ 2.3: la edad del alumno debe encajar en el rango de la clase
-- (min_age/max_age); la matrícula solo procede fuera del rango si se marca
-- excepcion_edad. No aplica a estados no activos (retirado/graduado).
create or replace function public.validate_enrollment_age() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_min smallint;
  v_max smallint;
  v_birth date;
  v_edad int;
begin
  if new.status = 'activo' and not new.excepcion_edad then
    select c.min_age, c.max_age, s.birth_date
      into v_min, v_max, v_birth
      from public.classes c
      join public.students s on s.id = new.student_id
     where c.id = new.class_id;

    if v_birth is null then
      raise exception 'El alumno no tiene fecha de nacimiento válida';
    end if;

    if v_min is not null or v_max is not null then
      v_edad := date_part('year', age(current_date, v_birth))::int;
      if (v_min is not null and v_edad < v_min)
         or (v_max is not null and v_edad > v_max) then
        raise exception
          'La edad (%) del alumno está fuera del rango (% - %) de la clase. Requiere excepción.',
          v_edad, v_min, v_max;
      end if;
    end if;
  end if;

  return new;
end $$;

create trigger trg_enrollments_validate_age
  before insert or update of class_id, student_id, status, excepcion_edad on public.enrollments
  for each row execute function public.validate_enrollment_age();

-- =====================================================
-- 7. SESIONES Y ASISTENCIA
-- =====================================================
create table public.class_sessions (
    id uuid primary key default gen_random_uuid (),
    -- REQ 2.2: una clase con sesiones NO se elimina (solo se desactiva)
    class_id uuid not null references public.classes (id) on delete restrict,
    session_date date not null default current_date, -- "date" era palabra confusa
    topic text,
    observations text,
    is_locked boolean not null default false, -- cerrada: solo admin edita
    -- Sello del envío de asistencia (REQ 3.2, lo llena el RPC enviar_sesion → C1)
    sent_by uuid references public.profiles (id) on delete set null,
    sent_at timestamptz,
    created_by uuid references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (class_id, session_date) -- no dos registros del mismo domingo
);

create index on public.class_sessions (session_date desc);

create trigger trg_sessions_updated before update on public.class_sessions
  for each row execute function public.set_updated_at();

-- REQ 5-integridad: la fecha de una sesión debe caer dentro del periodo lectivo
-- de su clase (se aplica a cualquier INSERT/UPDATE, incl. los RPCs).
create or replace function public.validate_session_date() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_start date;
  v_end date;
begin
  select p.start_date, p.end_date
    into v_start, v_end
    from public.classes c
    join public.academic_periods p on p.id = c.period_id
   where c.id = new.class_id;

  if v_start is null then
    raise exception 'La clase no tiene un periodo lectivo válido';
  end if;

  if new.session_date < v_start or new.session_date > v_end then
    raise exception 'La fecha de la sesión (%) debe estar dentro del periodo lectivo (% - %)',
      new.session_date, v_start, v_end;
  end if;

  -- REQ: solo domingos (dow = 0); el admin puede cualquier día. Va en el
  -- TRIGGER para cubrir todas las vías de escritura (guardar_registro_offline,
  -- open_class_session, inserts directos), no solo un RPC.
  if extract(dow from new.session_date) <> 0
     and not public.is_admin() then
    raise exception 'Solo se pueden registrar asistencias los domingos. El administrador puede registrar cualquier día del periodo lectivo.';
  end if;

  return new;
end $$;

create trigger trg_class_sessions_validate_date
  before insert or update of class_id, session_date on public.class_sessions
  for each row execute function public.validate_session_date();

create table public.student_attendance (
    session_id uuid not null references public.class_sessions (id) on delete cascade,
    student_id uuid not null references public.students (id) on delete cascade,
    status public.attendance_status not null default 'presente',
    notes text,
    recorded_by uuid references public.profiles (id) on delete set null,
    recorded_at timestamptz not null default now(),
    primary key (session_id, student_id)
);

create index on public.student_attendance (student_id);

create index on public.student_attendance (status);

-- Asistencia del STAFF (antes eran 2 booleanos rígidos)
create table public.staff_attendance (
    session_id uuid not null references public.class_sessions (id) on delete cascade,
    user_id uuid not null references public.profiles (id) on delete cascade,
    status public.attendance_status not null default 'presente',
    notes text,
    recorded_by uuid references public.profiles (id) on delete set null,
    recorded_at timestamptz not null default now(),
    primary key (session_id, user_id)
);

create index on public.staff_attendance (user_id);

-- =====================================================
-- 8. FINANZAS
-- =====================================================
create table public.finance_categories (
    id integer generated always as identity primary key,
    name text not null,
    type public.transaction_type not null,
    is_active boolean not null default true,
    created_at timestamptz not null default now()
);

create unique index finance_categories_unique on public.finance_categories (lower(name), type);

create table public.transactions (
    id uuid primary key default gen_random_uuid (),
    period_id uuid references public.academic_periods (id) on delete set null,
    type public.transaction_type not null,
    amount numeric(12, 2) not null check (amount > 0),
    currency char(3) not null default 'PEN',
    tx_date date not null default current_date check (tx_date <= current_date + 1),
    description text,
    category_id integer not null references public.finance_categories (id) on delete restrict,
    method public.payment_method not null default 'efectivo',
    receipt_url text,
    class_session_id uuid references public.class_sessions (id) on delete set null,
    registered_by uuid references public.profiles (id) on delete set null,
    is_locked boolean not null default false,
    -- REQ 3.3 doble control: NULL = transacción general; las ofrendas de
    -- sesión van 'pendiente' (maestro) o 'validada' (admin/tesorero directo)
    offering_status public.offering_status,
    validated_by uuid references public.profiles (id) on delete set null,
    validated_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index on public.transactions (tx_date desc);

create index on public.transactions (type, category_id);

create index on public.transactions (class_session_id);

-- REQ 3.3: máximo UNA ofrenda por sesión (transacciones ligadas a sesión)
create unique index transactions_offer_unique on public.transactions (class_session_id)
where
    class_session_id is not null;

create trigger trg_tx_updated before update on public.transactions
  for each row execute function public.set_updated_at();

-- Coherencia categoría/tipo + autocompletado de periodo y registrante
create or replace function public.validate_transaction()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_cat public.transaction_type;
begin
  -- REQ 3.3 (doble control): si la transacción está ligada a una sesión y la
  -- registra un maestro/ayudante, es SIEMPRE una ofrenda pendiente, de tipo
  -- ingreso, en la categoría "Ofrenda de clase" y sin sello de validación.
  -- El cliente no puede autovalidar ni convertir la ofrenda en egreso.
  if new.class_session_id is not null
     and not public.has_role(array['admin', 'tesorero']::public.user_role[]) then
    new.type := 'ingreso';
    new.offering_status := 'pendiente';
    new.is_locked := false;
    new.validated_by := null;
    new.validated_at := null;
    select id into new.category_id
    from public.finance_categories
    where name = 'Ofrenda de clase' and type = 'ingreso';
  end if;

  select type into v_cat from public.finance_categories where id = new.category_id;
  if v_cat is null then raise exception 'Categoría inexistente'; end if;
  if v_cat <> new.type then
    raise exception 'La categoría es de tipo % y la transacción es %', v_cat, new.type;
  end if;
  if new.registered_by is null then new.registered_by := auth.uid(); end if;
  if new.period_id is null then
    select id into new.period_id from public.academic_periods
     where new.tx_date between start_date and end_date
     order by is_active desc limit 1;
  end if;
  -- REQ 3.3: admin/tesorero registran directo => Validada; maestro => Pendiente; general => NULL.
  if new.class_session_id is not null then
    if public.has_role(array['admin', 'tesorero']::public.user_role[]) then
      new.offering_status := 'validada';
    elsif new.offering_status is null then
      new.offering_status := 'pendiente';
    end if;
  else
    new.offering_status := null;
  end if;
  return new;
end $$;

create trigger trg_validate_tx before insert or update on public.transactions
  for each row execute function public.validate_transaction();

insert into
    public.finance_categories (name, type)
values ('Ofrenda de clase', 'ingreso'),
    ('Ofrenda especial', 'ingreso'),
    ('Donación', 'ingreso'),
    (
        'Actividad / Campamento',
        'ingreso'
    ),
    ('Materiales', 'egreso'),
    ('Refrigerios', 'egreso'),
    ('Transporte', 'egreso'),
    (
        'Premios / Incentivos',
        'egreso'
    ),
    ('Otros egresos', 'egreso')
on conflict do nothing;

-- =====================================================
-- 9. RPC: abrir sesión y precargar asistencia (1 llamada desde la app)
-- =====================================================
create or replace function public.open_class_session(
  p_class_id uuid, p_date date default current_date, p_topic text default null
) returns uuid language plpgsql as $$   -- security invoker: respeta RLS
declare v_id uuid;
begin
  insert into public.class_sessions (class_id, session_date, topic, created_by)
  values (p_class_id, p_date, p_topic, auth.uid())
  on conflict (class_id, session_date)
    do update set topic = coalesce(excluded.topic, public.class_sessions.topic)
  returning id into v_id;

  insert into public.student_attendance (session_id, student_id, status, recorded_by)
  select v_id, e.student_id, 'ausente', auth.uid()
  from public.enrollments e
  where e.class_id = p_class_id and e.status = 'activo'
  on conflict do nothing;

  insert into public.staff_attendance (session_id, user_id, status, recorded_by)
  select v_id, cs.user_id, 'presente', auth.uid()
  from public.class_staff cs where cs.class_id = p_class_id
  on conflict do nothing;

  return v_id;
end $$;

-- =====================================================
-- 9b. ENVÍO (BLOQUEO) Y REAPERTURA DE SESIÓN CON AUDITORÍA
--     REQ 3.2: enviar marca is_locked + sello; reabrir solo admin y
--     queda registrado en session_events (REQ 1.29 trazabilidad).
-- =====================================================
create type public.session_event_action as enum ('enviado', 'reabierto');

create table public.session_events (
    id uuid primary key default gen_random_uuid (),
    session_id uuid not null references public.class_sessions (id) on delete cascade,
    action public.session_event_action not null,
    user_id uuid references public.profiles (id) on delete set null,
    created_at timestamptz not null default now()
);

create index on public.session_events (session_id, created_at desc);

alter table public.session_events enable row level security;

-- Lectura: gestión y staff de la clase (los clientes NO escriben: sin
-- policies de insert/update/delete; solo los RPC security definer lo hacen)
create policy session_events_select on public.session_events for
select to authenticated using (
        public.has_role (
            array['admin', 'pastor', 'tesorero']::public.user_role[]
        )
        or public.is_session_staff (session_id)
    );

-- =====================================================
-- 9c. AUDITORÍA INMUTABLE DE EVENTOS CRÍTICOS (REQ 5 trazabilidad)
--     Registra quién/cuándo/qué en asistencia, staff, matrículas y
--     movimientos. Append-only: sin DELETE en esas tablas (corrección
--     = UPDATE, que queda auditado con old/new).
-- =====================================================
create table public.audit_log (
    id bigserial primary key,
    table_name text not null check (
        table_name in (
            'student_attendance',
            'staff_attendance',
            'enrollments',
            'transactions',
            'profiles',
            'students'
        )
    ),
    operation text not null check (
        operation in ('INSERT', 'UPDATE', 'DELETE')
    ),
    record_id uuid not null,
    old_data jsonb,
    new_data jsonb,
    user_id uuid references public.profiles (id) on delete set null,
    created_at timestamptz not null default now()
);

create index on public.audit_log (
    table_name,
    record_id,
    created_at desc
);

create index on public.audit_log (created_at desc);

alter table public.audit_log enable row level security;

-- Sin policies de escritura: solo el trigger (security definer) inserta.
create policy audit_log_select on public.audit_log for
select to authenticated using (public.is_admin ());

-- Las tablas nuevas no heredan grants de Supabase; reotorgar SELECT
-- (RLS restringe las filas a admin mediante audit_log_select).
grant select on public.audit_log to anon, authenticated;

create or replace function public.audit_trigger ()
    returns trigger
    language plpgsql
    security definer
    set search_path = public
as $$
declare
    new_id uuid;
begin
    -- Tablas con PK compuesta (sin columna id): generar UUID determinista
    if tg_table_name = 'student_attendance' then
        new_id := md5(coalesce(new.session_id, old.session_id) || '|' || coalesce(new.student_id, old.student_id))::uuid;
    elsif tg_table_name = 'staff_attendance' then
        new_id := md5(coalesce(new.session_id, old.session_id) || '|' || coalesce(new.user_id, old.user_id))::uuid;
    else
        new_id := coalesce(new.id, old.id);
    end if;

    insert into public.audit_log (table_name, operation, record_id, old_data, new_data, user_id)
    values (
        tg_table_name,
        tg_op,
        new_id,
        case when tg_op in ('UPDATE', 'DELETE') then to_jsonb (old) else null end,
        case when tg_op in ('INSERT', 'UPDATE') then to_jsonb (new) else null end,
        auth.uid ()
    );
    return coalesce (new, old);
end;
$$;

create trigger trg_audit_attendance
    after insert or update or delete on public.student_attendance
    for each row execute function public.audit_trigger ();

create trigger trg_audit_staff_attendance
    after insert or update or delete on public.staff_attendance
    for each row execute function public.audit_trigger ();

create trigger trg_audit_enrollments
    after insert or update or delete on public.enrollments
    for each row execute function public.audit_trigger ();

create trigger trg_audit_transactions
    after insert or update or delete on public.transactions
    for each row execute function public.audit_trigger ();

-- REQ 5: creación/modificación/desactivación de usuarios auditada.
create trigger trg_audit_profiles
    after insert or update or delete on public.profiles
    for each row execute function public.audit_trigger ();

-- El borrado físico del alumno (RPC eliminar_alumno) queda registrado con
-- old_data y quién lo hizo. Solo DELETE: evita inflar audit_log con los
-- updates rutinarios de la ficha.
drop trigger if exists trg_audit_students on public.students;
create trigger trg_audit_students
    after delete on public.students
    for each row execute function public.audit_trigger ();

create or replace function public.enviar_sesion(
  p_session_id uuid,
  p_topic text default null,
  p_observations text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if not (public.is_admin () or public.session_staff_permission (p_session_id, 'registrar')) then
    raise exception 'No autorizado para enviar esta sesión';
  end if;

  if not exists (select 1 from public.class_sessions where id = p_session_id) then
    raise exception 'La sesión no existe';
  end if;

  -- Idempotente: si ya está bloqueada no falla ni reescribe el sello
  if not exists (
    select 1 from public.class_sessions where id = p_session_id and is_locked
  ) then
    -- Marca este UPDATE como parte del flujo autorizado de sellado para que
    -- guard_session_edit no lo bloquee (los UPDATE directos del cliente sí).
    perform set_config('asisdni.sello_autorizado', 'on', true);

    update public.class_sessions
    set is_locked = true,
        sent_by = auth.uid (),
        sent_at = now (),
        topic = coalesce (nullif (btrim (p_topic), ''), topic),
        observations = coalesce (nullif (btrim (p_observations), ''), observations)
    where id = p_session_id;

    insert into public.session_events (session_id, action, user_id)
    values (p_session_id, 'enviado', auth.uid ());
  end if;

  return p_session_id;
end $$;

create or replace function public.reabrir_sesion(p_session_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin () then
    raise exception 'Solo el administrador puede reabrir una sesión';
  end if;

  if not exists (select 1 from public.class_sessions where id = p_session_id) then
    raise exception 'La sesión no existe';
  end if;

  update public.class_sessions
  set is_locked = false, sent_by = null, sent_at = null
  where id = p_session_id;

  insert into public.session_events (session_id, action, user_id)
  values (p_session_id, 'reabierto', auth.uid ());

  return p_session_id;
end $$;

-- REQ 2.3: cambia el estado de una matrícula (activo/retirado/graduado).
-- El retiro conserva el historial y excluye al alumno de listas futuras;
-- al volver a 'activo' se limpia ended_at. Exige permiso 'matriculas' en la
-- clase (o rol admin/pastor). El cambio queda auditado por trg_audit_enrollments.
create or replace function public.cambiar_estado_matricula(
  p_enrollment_id uuid,
  p_status public.enrollment_status
) returns public.enrollments language plpgsql security definer set search_path = '' as $$
declare
  v_class_id uuid;
  v_row public.enrollments;
begin
  select class_id into v_class_id
  from public.enrollments
  where id = p_enrollment_id;

  if v_class_id is null then
    raise exception 'La matrícula no existe';
  end if;

  if not (public.has_role (array['admin', 'pastor']::public.user_role[])
          or public.class_staff_permission (v_class_id, 'matriculas')) then
    raise exception 'No autorizado para gestionar matrículas de esta clase';
  end if;

  update public.enrollments
  set status = p_status,
      ended_at = case when p_status = 'activo' then null else now() end
  where id = p_enrollment_id
  returning * into v_row;

  return v_row;
end $$;

-- =====================================================
-- 9c2. ELIMINACIÓN FÍSICA DE ALUMNOS (solo admin)
--      Borrado definitivo para registros erróneos (duplicados creados
--      durante fallos del sistema). Se bloquea si el alumno tiene
--      asistencias: la trazabilidad de sesiones ya enviadas no se rompe;
--      para esos casos se usa retirar/desactivar. Las cascadas eliminan
--      matrículas y vínculos de apoderados (los apoderados se conservan).
-- =====================================================
create or replace function public.eliminar_alumno(p_student_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre text;
  v_asistencias int;
begin
  if not public.is_admin() then
    raise exception 'No autorizado para eliminar alumnos';
  end if;

  select full_name into v_nombre
  from public.students
  where id = p_student_id;

  if v_nombre is null then
    raise exception 'El alumno no existe';
  end if;

  select count(*) into v_asistencias
  from public.student_attendance
  where student_id = p_student_id;

  if v_asistencias > 0 then
    raise exception
      'El alumno % tiene % registro(s) de asistencia y no puede eliminarse. Retíralo de sus clases en su lugar.',
      v_nombre, v_asistencias;
  end if;

  delete from public.students where id = p_student_id;
end $$;

-- El grant por defecto cae en PUBLIC (incluye anon): quitarlo. La app llama
-- como authenticated (conserva EXECUTE explícito).
revoke execute on function public.eliminar_alumno(uuid) from public;

-- =====================================================
-- 9d. OFFLINE-FIRST (REQ 5): guardado transaccional e idempotente
--     Reemplaza el flujo multi-llamada del cliente por UNA llamada atómica.
--     La cola offline (expo-sqlite) la re-ejecuta al recuperar conexión
--     sin duplicar datos (sesión por class_id+fecha, ofrenda única por
--     sesión, envío idempotente).
-- =====================================================
create or replace function public.guardar_registro_offline(p_payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_class_id uuid := (p_payload ->> 'class_id')::uuid;
  v_date date := (p_payload ->> 'date')::date;
  v_topic text := nullif (btrim (coalesce (p_payload ->> 'topic', '')), '');
  v_obs text := nullif (btrim (coalesce (p_payload ->> 'observations', '')), '');
  v_maestra boolean := coalesce ((p_payload ->> 'asistencia_maestra')::boolean, true);
  v_monto numeric := coalesce ((p_payload ->> 'ofrenda')::numeric, 0);
  v_sid uuid;
  v_cat integer;
  r record;
begin
  if v_class_id is null
     or not exists (select 1 from public.classes where id = v_class_id) then
    raise exception 'La clase no existe';
  end if;

  if not (public.is_admin () or public.class_staff_permission (v_class_id, 'registrar')) then
    raise exception 'No autorizado para registrar esta clase';
  end if;

  -- REQ 1.2: el ayudante solo reporta ofrenda si tiene permiso 'dinero'
  if v_monto > 0
     and not public.is_admin ()
     and not public.class_staff_permission (v_class_id, 'dinero') then
    raise exception 'No autorizado para reportar ofrenda en esta clase';
  end if;

  -- REQ 3.2: una sesión ya enviada (bloqueada) no puede re-editarse. Solo el
  -- admin puede reabrirla (vía reabrir_sesion) o volver a guardar el registro.
  if not public.is_admin ()
     and exists (
       select 1
       from public.class_sessions
       where class_id = v_class_id and session_date = v_date and is_locked
     ) then
    raise exception 'La sesión ya fue enviada y está bloqueada';
  end if;

  -- 1) Sesión (idempotente: mismo class_id+fecha devuelve la misma sesión)
  insert into public.class_sessions (class_id, session_date, topic, created_by)
  values (v_class_id, v_date, v_topic, auth.uid ())
  on conflict (class_id, session_date)
    do update set topic = coalesce (excluded.topic, public.class_sessions.topic)
  returning id into v_sid;

  -- 1b) Precarga de matriculados activos y staff (idempotente)
  insert into public.student_attendance (session_id, student_id, status, recorded_by)
  select v_sid, e.student_id, 'ausente', auth.uid ()
  from public.enrollments e
  where e.class_id = v_class_id and e.status = 'activo'
  on conflict do nothing;

  insert into public.staff_attendance (session_id, user_id, status, recorded_by)
  select v_sid, cs.user_id, 'presente', auth.uid ()
  from public.class_staff cs
  where cs.class_id = v_class_id
  on conflict do nothing;

  -- 2) Asistencias elegidas en la UI (upsert por alumno)
  for r in
    select * from jsonb_to_recordset (coalesce (p_payload -> 'asistencias', '[]'::jsonb))
      as x (student_id uuid, status text)
  loop
    if r.status not in ('presente', 'ausente', 'tardanza', 'justificado') then
      raise exception 'Estado de asistencia inválido';
    end if;

    -- REQ 3.1: solo se registra asistencia de alumnos matriculados activos
    if not exists (
      select 1
      from public.enrollments e
      where e.class_id = v_class_id and e.student_id = r.student_id and e.status = 'activo'
    ) then
      raise exception 'El alumno no está matriculado en la clase';
    end if;

    insert into public.student_attendance (session_id, student_id, status, recorded_by)
    values (v_sid, r.student_id, r.status::public.attendance_status, auth.uid ())
    on conflict (session_id, student_id)
      do update set status = excluded.status, recorded_by = auth.uid ();
  end loop;

  -- 3) Titular según toggle de la maestra
  update public.staff_attendance sa
  set status = case when v_maestra then 'presente'::public.attendance_status else 'ausente'::public.attendance_status end,
      recorded_by = auth.uid ()
  from public.class_staff cs
  where
    cs.class_id = v_class_id
    and cs.role_in_class = 'titular'
    and sa.session_id = v_sid
    and sa.user_id = cs.user_id;

  -- 4) Ofrenda (una sola por sesión: transactions_offer_unique)
  if v_monto > 0 then
    select id into v_cat
    from public.finance_categories
    where name = 'Ofrenda de clase' and type = 'ingreso';

    if v_cat is not null
       and not exists (
         select 1 from public.transactions t where t.class_session_id = v_sid
       ) then
      insert into public.transactions (
        type, amount, category_id, description, method, class_session_id, tx_date
      )
      values (
        'ingreso',
        v_monto,
        v_cat,
        'Ofrenda - ' || (select name from public.classes where id = v_class_id),
        'efectivo',
        v_sid,
        v_date
      );
    end if;
  end if;

  -- 5) Envío/bloqueo (idempotente: no reescribe sello si ya bloqueada)
  perform public.enviar_sesion (v_sid, v_topic, v_obs);

  return v_sid;
end $$;

revoke all on function public.guardar_registro_offline from anon;

grant
execute on function public.guardar_registro_offline to authenticated;

revoke all on function public.enviar_sesion from anon;

grant execute on function public.enviar_sesion to authenticated;

revoke all on function public.reabrir_sesion from anon;

grant execute on function public.reabrir_sesion to authenticated;

-- =====================================================
-- 9c. DOBLE CONTROL DE OFRENDAS (REQ 3.3)
--     Tesorero/admin validan o rechazan la ofrenda pendiente.
-- =====================================================
create or replace function public.validar_ofrenda(p_transaction_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role(array['admin', 'tesorero']::public.user_role[]) then
    raise exception 'Solo administrador o tesorero pueden validar ofrendas';
  end if;

  update public.transactions
  set offering_status = 'validada',
      validated_by = auth.uid (),
      validated_at = now (),
      is_locked = true
  where id = p_transaction_id and offering_status = 'pendiente';

  if not found then
    raise exception 'La ofrenda no existe o no está pendiente';
  end if;

  return p_transaction_id;
end $$;

create or replace function public.rechazar_ofrenda(p_transaction_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role(array['admin', 'tesorero']::public.user_role[]) then
    raise exception 'Solo administrador o tesorero pueden rechazar ofrendas';
  end if;

  update public.transactions
  set offering_status = 'rechazada',
      validated_by = auth.uid (),
      validated_at = now (),
      is_locked = true
  where id = p_transaction_id and offering_status = 'pendiente';

  if not found then
    raise exception 'La ofrenda no existe o no está pendiente';
  end if;

  return p_transaction_id;
end $$;

revoke all on function public.validar_ofrenda from anon;

grant execute on function public.validar_ofrenda to authenticated;

revoke all on function public.rechazar_ofrenda from anon;

grant execute on function public.rechazar_ofrenda to authenticated;

-- =====================================================
-- 10. VISTAS (security_invoker => heredan RLS)
-- =====================================================
drop view if exists public.v_session_summary;

create view public.v_session_summary
with (security_invoker = true) as
select
    s.id as session_id,
    s.class_id,
    c.period_id,
    c.name as class_name,
    s.session_date,
    s.topic,
    count(sa.student_id) as matriculados,
    count(*) filter (
        where
            sa.status = 'presente'
    ) as presentes,
    count(*) filter (
        where
            sa.status = 'tardanza'
    ) as tardanzas,
    count(*) filter (
        where
            sa.status = 'ausente'
    ) as ausentes,
    coalesce(
        sum(t.amount) filter (
            where
                t.type = 'ingreso'
                and coalesce(t.offering_status, 'validada') = 'validada'
        ),
        0
    ) as ofrenda
from public.class_sessions s
    join public.classes c on c.id = s.class_id
    left join public.student_attendance sa on sa.session_id = s.id
    left join public.transactions t on t.class_session_id = s.id
group by
    s.id,
    c.period_id,
    c.name;

grant select on public.v_session_summary to anon, authenticated;

-- REQ 3.4: el balance solo computa ofrendas 'validada'; pendientes y
-- rechazadas se excluyen (saldo por confirmar se muestra aparte).
-- Los egresos generales son los únicos que suman como gasto.
create or replace view public.v_finance_monthly
with (security_invoker = true) as
select
    date_trunc('month', tx_date)::date as mes,
    sum(amount) filter (
        where
            type = 'ingreso'
            and coalesce(offering_status, 'validada') = 'validada'
    ) as ingresos,
    sum(amount) filter (
        where
            type = 'egreso'
            and offering_status is null
    ) as egresos,
    coalesce(
        sum(amount) filter (
            where
                type = 'ingreso'
                and coalesce(offering_status, 'validada') = 'validada'
        ),
        0
    ) - coalesce(
        sum(amount) filter (
            where
                type = 'egreso'
                and offering_status is null
        ),
        0
    ) as saldo_mes
from public.transactions
group by
    1
order by 1 desc;

grant select on public.v_finance_monthly to anon, authenticated;

create or replace view public.v_students_detail
with (security_invoker = true) as
select st.*, date_part('year', age (st.birth_date))::int as edad
from public.students st;

grant select on public.v_students_detail to anon, authenticated;

-- =====================================================
-- 11. RLS
-- =====================================================
alter table public.profiles enable row level security;

alter table public.guardians enable row level security;

alter table public.students enable row level security;

alter table public.student_guardians enable row level security;

alter table public.academic_periods enable row level security;

alter table public.classes enable row level security;

alter table public.class_staff enable row level security;

alter table public.enrollments enable row level security;

alter table public.class_sessions enable row level security;

alter table public.student_attendance enable row level security;

alter table public.staff_attendance enable row level security;

alter table public.finance_categories enable row level security;

alter table public.transactions enable row level security;

-- PROFILES
-- Visibles: uno mismo, admin/pastor/tesorero (gestionan cuentas/finanzas) y
-- el staff que comparte clase (necesario para ver titulares/co-teachers).
drop policy if exists profiles_select on public.profiles;

create policy profiles_select on public.profiles for
select to authenticated using (
        id = auth.uid ()
        or public.has_role (
            array['admin', 'pastor', 'tesorero']::public.user_role[]
        )
        or exists (
            select 1
            from public.class_staff cs
                join public.class_staff me on me.class_id = cs.class_id
            where
                cs.user_id = id
                and me.user_id = auth.uid ()
        )
    );

create policy profiles_update_self on public.profiles
for update
    to authenticated using (id = auth.uid ())
with
    check (
        id = auth.uid ()
        and role = public.my_role ()
    );
-- no auto-escalar rol
create policy profiles_admin_all on public.profiles for all to authenticated using (public.is_admin ())
with
    check (public.is_admin ());

-- CATÁLOGOS: lectura para todo el staff, escritura admin
create policy periods_select on public.academic_periods for
select to authenticated using (true);

create policy periods_write on public.academic_periods for all to authenticated using (public.is_admin ())
with
    check (public.is_admin ());

-- CLASES: visibles solo para el staff de la clase y roles de gestión.
-- Un maestro ya no ve las secciones ajenas (REQ 1.2).
drop policy if exists classes_select on public.classes;

create policy classes_select on public.classes for
select to authenticated using (
        public.has_role (
            array['admin', 'pastor', 'tesorero']::public.user_role[]
        )
        or public.is_class_staff (id)
    );

create policy classes_insert on public.classes for insert to authenticated
with
    check (
        public.has_role (
            array['admin', 'pastor']::public.user_role[]
        )
    );

create policy classes_update on public.classes
for update
    to authenticated using (
        public.has_role (
            array['admin', 'pastor']::public.user_role[]
        )
    )
with
    check (
        public.has_role (
            array['admin', 'pastor']::public.user_role[]
        )
    );

-- REQ 2.2: una clase con sesiones o matrículas NO se elimina (solo desactivar).
-- El FK on delete restrict respalda esto a nivel de esquema.
create policy classes_delete on public.classes for delete to authenticated using (
    public.has_role (
        array['admin', 'pastor']::public.user_role[]
    )
    and not exists (
        select 1
        from public.class_sessions
        where
            class_id = id
    )
    and not exists (
        select 1
        from public.enrollments
        where
            class_id = id
    )
);

-- STAFF de clase: visible para el propio staff de esa clase y roles de gestión
drop policy if exists class_staff_select on public.class_staff;

create policy class_staff_select on public.class_staff for
select to authenticated using (
        public.has_role (
            array['admin', 'pastor']::public.user_role[]
        )
        or public.is_class_staff (class_id)
    );

create policy class_staff_write on public.class_staff for all to authenticated using (
    public.has_role (
        array['admin', 'pastor']::public.user_role[]
    )
)
with
    check (
        public.has_role (
            array['admin', 'pastor']::public.user_role[]
        )
    );

create policy fincat_select on public.finance_categories for
select to authenticated using (true);

create policy fincat_write on public.finance_categories for all to authenticated using (
    public.has_role (
        array['admin', 'tesorero']::public.user_role[]
    )
)
with
    check (
        public.has_role (
            array['admin', 'tesorero']::public.user_role[]
        )
    );

-- ALUMNOS: cada maestro ve solo a los de sus clases.
-- IMPORTANTE: la política SELECT usa referencia directa a created_by (no
-- can_view_student) porque INSERT ... RETURNING (el .select() del cliente)
-- evalúa la política sobre la fila nueva, y un subquery a la misma tabla
-- students no ve la fila recién insertada (mismo statement) -> RLS deniega.
create policy students_select on public.students for
select to authenticated using (
    public.has_role (
        array['admin', 'pastor']::public.user_role[]
    )
    or created_by = auth.uid ()
    or exists (
        select 1
        from public.enrollments e
        join public.class_staff cs on cs.class_id = e.class_id
        where e.student_id = students.id and cs.user_id = auth.uid ()
    )
);

create policy students_insert on public.students for insert to authenticated
with
    check (
        public.has_role (
            array['admin', 'pastor', 'maestro']::public.user_role[]
        )
    );

create policy students_update on public.students
for update
    to authenticated using (public.can_view_student (id))
with
    check (public.can_view_student (id));

-- REQ 2.3/5: un alumno con historial (matrículas o asistencias) NO se borra;
-- solo se desactiva (is_active=false). El retiro preserva la trazabilidad.
drop policy if exists students_delete on public.students;

create policy students_delete on public.students for delete to authenticated using (
    public.is_admin ()
    and not exists (
        select 1
        from public.enrollments
        where
            student_id = id
    )
    and not exists (
        select 1
        from public.student_attendance
        where
            student_id = id
    )
);

-- APODERADOS: visibles si están ligados a un alumno visible
create policy guardians_select on public.guardians for
select to authenticated using (
        public.has_role (
            array['admin', 'pastor']::public.user_role[]
        )
        or exists (
            select 1
            from public.student_guardians sg
            where
                sg.guardian_id = id
                and public.can_view_student (sg.student_id)
        )
    );

-- APODERADOS: el maestro solo puede CREAR apoderados y editar/eliminar los
-- que estén ligados a alumnos de sus clases (REQ 2.4). Admin/pastor: todo.
drop policy if exists guardians_write on public.guardians;

create policy guardians_insert on public.guardians for insert to authenticated
with
    check (
        public.has_role (
            array['admin', 'pastor', 'maestro']::public.user_role[]
        )
    );

create policy guardians_update on public.guardians
for update
    to authenticated using (
        public.has_role (
            array['admin', 'pastor']::public.user_role[]
        )
        or exists (
            select 1
            from public.student_guardians sg
            where
                sg.guardian_id = id
                and public.can_view_student (sg.student_id)
        )
    )
with
    check (
        public.has_role (
            array['admin', 'pastor']::public.user_role[]
        )
        or exists (
            select 1
            from public.student_guardians sg
            where
                sg.guardian_id = id
                and public.can_view_student (sg.student_id)
        )
    );

create policy guardians_delete on public.guardians for delete to authenticated using (
    public.has_role (
        array['admin', 'pastor']::public.user_role[]
    )
    or exists (
        select 1
        from public.student_guardians sg
        where
            sg.guardian_id = id
            and public.can_view_student (sg.student_id)
    )
);

create policy stu_guard_select on public.student_guardians for
select to authenticated using (
        public.can_view_student (student_id)
    );

create policy stu_guard_write on public.student_guardians for all to authenticated using (
    public.can_view_student (student_id)
)
with
    check (
        public.can_view_student (student_id)
    );

-- MATRÍCULA
create policy enroll_select on public.enrollments for
select to authenticated using (
        public.has_role (
            array['admin', 'pastor']::public.user_role[]
        )
        or public.is_class_staff (class_id)
    );

-- Sin DELETE (inmutabilidad, REQ 5): las correcciones de matrícula son
-- UPDATE, que queda auditada en audit_log con old/new. REQ 1.2: solo quien
-- tenga el permiso 'matriculas' (o el titular/admin) gestiona matrículas.
create policy enroll_insert on public.enrollments for insert to authenticated
with
    check (
        public.has_role (
            array['admin', 'pastor']::public.user_role[]
        )
        or public.class_staff_permission (class_id, 'matriculas')
    );

create policy enroll_update on public.enrollments
for update
    to authenticated using (
        public.has_role (
            array['admin', 'pastor']::public.user_role[]
        )
        or public.class_staff_permission (class_id, 'matriculas')
    )
with
    check (
        public.has_role (
            array['admin', 'pastor']::public.user_role[]
        )
        or public.class_staff_permission (class_id, 'matriculas')
    );

-- SESIONES
create policy sessions_select on public.class_sessions for
select to authenticated using (
        public.has_role (
            array['admin', 'pastor', 'tesorero']::public.user_role[]
        )
        or public.is_class_staff (class_id)
    );

create policy sessions_insert on public.class_sessions for insert to authenticated
with
    check (
        public.is_admin ()
        or public.class_staff_permission (class_id, 'registrar')
    );

create policy sessions_update on public.class_sessions
for update
    to authenticated using (
        public.is_admin ()
        or (
            public.is_class_staff (class_id)
            and not is_locked
        )
    )
with
    check (
        public.is_admin ()
        or public.is_class_staff (class_id)
    );

-- REQ 3.2: el staff no puede sellar (is_locked/sent_by/sent_at) ni mover una
-- sesión a otra clase por UPDATE directo: eso solo debe ocurrir vía
-- enviar_sesion/reabrir_sesion (con auditoría en session_events) o por admin.
-- enviar_sesion marca la GUC transaccional 'asisdni.sello_autorizado' para
-- que sus propios UPDATEs (dentro de guardar_registro_offline, p. ej. cuando
-- lo ejecuta el staff con permiso 'registrar') no sean bloqueados.
create or replace function public.guard_session_edit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin ()
     and current_setting('asisdni.sello_autorizado', true) is distinct from 'on'
     and (
       new.is_locked is distinct from old.is_locked
       or new.sent_by is distinct from old.sent_by
       or new.sent_at is distinct from old.sent_at
       or new.class_id is distinct from old.class_id
     ) then
    raise exception 'No autorizado: el sello y la clase de una sesión solo cambian por el flujo de envío (admin)';
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_session_edit on public.class_sessions;

create trigger trg_guard_session_edit
before update on public.class_sessions
for each row execute function public.guard_session_edit();

-- REQ 2.2: una sesión con asistencia registrada NO se elimina
create policy sessions_delete on public.class_sessions for delete to authenticated using (
    public.is_admin ()
    and not exists (
        select 1
        from public.student_attendance
        where
            session_id = id
    )
    and not exists (
        select 1
        from public.staff_attendance
        where
            session_id = id
    )
);

-- ASISTENCIA ALUMNOS
-- El tesorero lee (no escribe) para validar ofrendas contra el total real
-- de asistentes (REQ 3.2/3.3). No toma asistencia: stu_att_insert/update lo excluyen.
create policy stu_att_select on public.student_attendance for
select to authenticated using (
        public.has_role (
            array['admin', 'pastor', 'tesorero']::public.user_role[]
        )
        or public.is_session_staff (session_id)
    );

-- REQ 3.2 + 5-trazabilidad: tras el bloqueo (is_locked) solo el admin edita
-- la asistencia. Sin DELETE (inmutabilidad): las correcciones son UPDATE,
-- que quedan auditadas en audit_log con old/new.
create policy stu_att_insert on public.student_attendance for insert to authenticated
with
    check (
        public.is_admin ()
        or (
            public.session_staff_permission (session_id, 'registrar')
            and not exists (
                select 1
                from public.class_sessions cs
                where
                    cs.id = session_id
                    and cs.is_locked
            )
        )
    );

create policy stu_att_update on public.student_attendance
for update
    to authenticated using (
        public.is_admin ()
        or (
            public.session_staff_permission (session_id, 'registrar')
            and not exists (
                select 1
                from public.class_sessions cs
                where
                    cs.id = session_id
                    and cs.is_locked
            )
        )
    )
with
    check (
        public.is_admin ()
        or (
            public.session_staff_permission (session_id, 'registrar')
            and not exists (
                select 1
                from public.class_sessions cs
                where
                    cs.id = session_id
                    and cs.is_locked
            )
        )
    );

-- ASISTENCIA STAFF
create policy staff_att_select on public.staff_attendance for
select to authenticated using (
        public.has_role (
            array['admin', 'pastor']::public.user_role[]
        )
        or user_id = auth.uid ()
        or public.is_session_staff (session_id)
    );

-- REQ 3.2 + 5-trazabilidad: tras el bloqueo (is_locked) solo el admin edita
-- la asistencia del staff. Sin DELETE (inmutabilidad).
create policy staff_att_insert on public.staff_attendance for insert to authenticated
with
    check (
        public.is_admin ()
        or (
            public.session_staff_permission (session_id, 'registrar')
            and not exists (
                select 1
                from public.class_sessions cs
                where
                    cs.id = session_id
                    and cs.is_locked
            )
        )
    );

create policy staff_att_update on public.staff_attendance
for update
    to authenticated using (
        public.is_admin ()
        or (
            public.session_staff_permission (session_id, 'registrar')
            and not exists (
                select 1
                from public.class_sessions cs
                where
                    cs.id = session_id
                    and cs.is_locked
            )
        )
    )
with
    check (
        public.is_admin ()
        or (
            public.session_staff_permission (session_id, 'registrar')
            and not exists (
                select 1
                from public.class_sessions cs
                where
                    cs.id = session_id
                    and cs.is_locked
            )
        )
    );

-- FINANZAS: tesorero/admin manejan; pastor solo lee; maestro solo reporta la ofrenda de SU sesión
create policy tx_select on public.transactions for
select to authenticated using (
        public.has_role (
            array['admin', 'tesorero', 'pastor']::public.user_role[]
        )
        or (
            class_session_id is not null
            and public.is_session_staff (class_session_id)
        )
    );

create policy tx_insert on public.transactions for insert to authenticated
  with check (
    public.has_role(array['admin','tesorero']::public.user_role[])
    or (type = 'ingreso' and class_session_id is not null and public.session_staff_permission(class_session_id, 'dinero'))
  );

-- REQ 3.3: el maestro puede CORREGIR el monto de su ofrenda mientras siga
-- pendiente (el with check impide que la marque validada/rechazada).
create policy tx_update on public.transactions
for update
    to authenticated using (
        public.is_admin ()
        or (
            public.has_role (
                array['tesorero']::public.user_role[]
            )
            and not is_locked
        )
        or (
            class_session_id is not null
            and offering_status = 'pendiente'
            and public.session_staff_permission (class_session_id, 'dinero')
        )
    )
with
    check (
        public.has_role (
            array['admin', 'tesorero']::public.user_role[]
        )
        or (
            class_session_id is not null
            and offering_status = 'pendiente'
            and public.session_staff_permission (class_session_id, 'dinero')
        )
    );

-- Sin DELETE (inmutabilidad, REQ 5): los movimientos solo se corrigen
-- con UPDATE (auditado en audit_log), nunca se borran.

-- =====================================================
-- 12. PERMISOS
-- =====================================================
revoke all on all tables in schema public from anon;

revoke all on all functions in schema public from anon;

grant usage on schema public to authenticated;

grant
select, insert,
update, delete on all tables in schema public to authenticated;

grant usage,
select on all sequences in schema public to authenticated;

grant execute on all functions in schema public to authenticated;

-- Si necesitas forzar tu propio rol admin después de registrarte:
-- update public.profiles set role = 'admin' where email = 'tu-correo@gmail.com';

-- =====================================================
-- 13. STORAGE: buckets privados + policies
-- =====================================================
insert into
    storage.buckets (
        id,
        name,
        public,
        file_size_limit,
        allowed_mime_types
    )
values (
        'avatars',
        'avatars',
        false,
        3145728,
        array[
            'image/jpeg',
            'image/png',
            'image/webp'
        ]
    ),
    (
        'student-photos',
        'student-photos',
        false,
        3145728,
        array[
            'image/jpeg',
            'image/png',
            'image/webp'
        ]
    ),
    (
        'receipts',
        'receipts',
        false,
        5242880,
        array[
            'image/jpeg',
            'image/png',
            'image/webp',
            'application/pdf'
        ]
    )
on conflict (id) do nothing;

-- Helper: primer segmento de la ruta como uuid (null si no es uuid)
create or replace function public.path_uuid(p_name text)
returns uuid language sql immutable as $$
  select case when (storage.foldername(p_name))[1] ~*
    '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then ((storage.foldername(p_name))[1])::uuid end;
$$;

-- AVATARS: ruta = <auth.uid()>/foto.jpg
-- Lectura restringida: solo tu avatar (o admin). REQ 5-privacidad.
drop policy if exists avatars_read on storage.objects;

create policy avatars_read on storage.objects for
select to authenticated using (
    bucket_id = 'avatars'
    and (
        public.path_uuid (name) = auth.uid ()
        or public.is_admin ()
    )
);

create policy avatars_write on storage.objects for insert to authenticated
with
    check (
        bucket_id = 'avatars'
        and public.path_uuid (name) = auth.uid ()
    );

create policy avatars_update on storage.objects
for update
    to authenticated using (
        bucket_id = 'avatars'
        and public.path_uuid (name) = auth.uid ()
    );

create policy avatars_delete on storage.objects for delete to authenticated using (
    bucket_id = 'avatars'
    and (
        public.path_uuid (name) = auth.uid ()
        or public.is_admin ()
    )
);

-- FOTOS DE ALUMNOS: ruta = <student_id>/foto.jpg  (respeta quién puede ver al alumno)
create policy student_photos_read on storage.objects for
select to authenticated using (
        bucket_id = 'student-photos'
        and public.can_view_student (public.path_uuid (name))
    );

create policy student_photos_write on storage.objects for insert to authenticated
with
    check (
        bucket_id = 'student-photos'
        and public.can_view_student (public.path_uuid (name))
    );

create policy student_photos_update on storage.objects
for update
    to authenticated using (
        bucket_id = 'student-photos'
        and public.can_view_student (public.path_uuid (name))
    );

create policy student_photos_delete on storage.objects for delete to authenticated using (
    bucket_id = 'student-photos'
    and public.is_admin ()
);

-- BOLETAS/COMPROBANTES: solo tesorería y admin
create policy receipts_read on storage.objects for
select to authenticated using (
        bucket_id = 'receipts'
        and public.has_role (
            array['admin', 'tesorero', 'pastor']::public.user_role[]
        )
    );

create policy receipts_write on storage.objects for insert to authenticated
with
    check (
        bucket_id = 'receipts'
        and public.has_role (
            array['admin', 'tesorero']::public.user_role[]
        )
    );

create policy receipts_delete on storage.objects for delete to authenticated using (
    bucket_id = 'receipts'
    and public.is_admin ()
);

-- =====================================================
-- 14. DEV ONLY · AUTO-CONFIRMAR EMAIL  (¡quitar en producción!)
-- En PRODUCCIÓN el trigger dev está DROPADO (requiere verificación de correo).
-- Para re-habilitarlo SOLO en desarrollo, descomenta estas dos líneas:
--     create trigger trg_auto_confirm_email
--         after insert on auth.users
--         for each row execute function public.auto_confirm_email();
-- =====================================================
create or replace function public.auto_confirm_email()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
    update auth.users
       set email_confirmed_at = coalesce(email_confirmed_at, now())
     where id = new.id
       and email_confirmed_at is null;
    return new;
end $$;

drop trigger if exists trg_auto_confirm_email on auth.users;