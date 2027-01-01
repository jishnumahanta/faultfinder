-- Shared boards: a teacher plants a fault, students probe it, the teacher replays what they did.
--
-- The fault must never reach a student's browser. The teacher's browser works out every reading the
-- broken board can give and stores them here; students get one reading at a time through the functions
-- below and have no access to any table.

create table public.boards (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  -- No owner: an example board that comes with the app.
  owner_id   text default auth.uid() references auth."user"(id) on delete cascade,
  circuit_id text not null check (circuit_id ~ '^[a-z0-9-]{1,40}$'),
  title      text not null check (char_length(btrim(title)) between 1 and 80),
  complaint  text not null check (char_length(btrim(complaint)) between 1 and 400),
  fault      jsonb not null check (jsonb_typeof(fault) = 'object' and octet_length(fault::text) < 300),
  -- Every answer that fits the readings, as "R1 open". Some faults cannot be told apart.
  accepted   jsonb not null check (jsonb_typeof(accepted) = 'array' and octet_length(accepted::text) < 2000),
  -- "dcv a gnd": 4.98, or null when the meter shows OL.
  readings   jsonb not null check (jsonb_typeof(readings) = 'object' and octet_length(readings::text) < 40000),
  -- Scope samples for each point, on boards driven by a signal.
  traces     jsonb not null default '{}' check (jsonb_typeof(traces) = 'object' and octet_length(traces::text) < 40000),
  -- The lamps that light up, which anyone can see without a meter.
  lit        jsonb not null default '[]' check (jsonb_typeof(lit) = 'array' and octet_length(lit::text) < 300),
  is_open    boolean not null default true,
  created_at timestamptz not null default now()
);
create index boards_owner_idx on public.boards (owner_id, created_at desc);

create table public.attempts (
  id          uuid primary key default gen_random_uuid(),
  board_id    uuid not null references public.boards(id) on delete cascade,
  student     text not null check (char_length(btrim(student)) between 1 and 40),
  started_at  timestamptz not null default now(),
  finished_at timestamptz
);
create index attempts_board_idx on public.attempts (board_id, started_at);

create table public.steps (
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  seq        int not null,
  kind       text not null check (kind in ('reading', 'answer')),
  mode       text,
  red        text,
  black      text,
  value      double precision,           -- null on a reading means OL
  part       text check (char_length(part) <= 20),
  fault_kind text check (fault_kind in ('open', 'short', 'wrong-value', 'leaky')),
  correct    boolean,
  at         timestamptz not null default now(),
  primary key (attempt_id, seq)
);

alter table public.boards enable row level security;
alter table public.attempts enable row level security;
alter table public.steps enable row level security;

create policy boards_select_own on public.boards for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy boards_insert_own on public.boards for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy boards_update_own on public.boards for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy boards_delete_own on public.boards for delete to authenticated
  using ((select auth.uid()) = owner_id);

create policy attempts_select_teacher on public.attempts for select to authenticated
  using (exists (select 1 from public.boards b where b.id = board_id and b.owner_id = (select auth.uid())));
create policy attempts_delete_teacher on public.attempts for delete to authenticated
  using (exists (select 1 from public.boards b where b.id = board_id and b.owner_id = (select auth.uid())));

create policy steps_select_teacher on public.steps for select to authenticated
  using (exists (
    select 1 from public.attempts a join public.boards b on b.id = a.board_id
    where a.id = attempt_id and b.owner_id = (select auth.uid())));

-- The code, owner and creation time are never the caller's to choose.
grant select, delete on public.boards to authenticated;
grant insert (circuit_id, title, complaint, fault, accepted, readings, traces, lit) on public.boards to authenticated;
grant update (title, complaint, is_open) on public.boards to authenticated;
grant select, delete on public.attempts to authenticated;
grant select on public.steps to authenticated;

-- Keeps one account from filling the free database. Row level security limits the count to the caller's rows.
create function public.limit_boards() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.boards where owner_id = new.owner_id) >= 50 then
    raise exception 'too_many_boards';
  end if;
  return new;
end $$;
create trigger limit_boards before insert on public.boards for each row execute function public.limit_boards();

-- What a student may know before probing. Null when the code is wrong.
create function public.open_board(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('circuit_id', circuit_id, 'title', title, 'complaint', complaint, 'lit', lit, 'is_open', is_open)
  from public.boards where code = upper(btrim(p_code))
$$;

-- The attempt's id is random and known only to this student and the board's teacher, so it works as the key.
create function public.start_attempt(p_code text, p_student text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_board public.boards;
  v_id uuid;
begin
  select * into v_board from public.boards where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'no_such_board'; end if;
  if not v_board.is_open then raise exception 'board_closed'; end if;
  if char_length(btrim(coalesce(p_student, ''))) not between 1 and 40 then raise exception 'bad_name'; end if;
  if v_board.owner_id is null then
    delete from public.attempts where board_id = v_board.id and started_at < now() - interval '1 day';
  end if;
  if (select count(*) from public.attempts where board_id = v_board.id) >= (case when v_board.owner_id is null then 2000 else 200 end) then
    raise exception 'board_full';
  end if;
  insert into public.attempts (board_id, student) values (v_board.id, btrim(p_student)) returning id into v_id;
  return v_id;
end $$;

-- Locks the attempt, so two quick taps get two step numbers, and returns the next number.
create schema private;
create function private.next_step(p_attempt uuid) returns int
language plpgsql set search_path = '' as $$
declare
  v_finished timestamptz;
  v_open boolean;
  v_seq int;
begin
  select a.finished_at, b.is_open into v_finished, v_open
    from public.attempts a join public.boards b on b.id = a.board_id
    where a.id = p_attempt for update of a;
  if not found then raise exception 'no_such_attempt'; end if;
  if v_finished is not null then raise exception 'already_solved'; end if;
  if not v_open then raise exception 'board_closed'; end if;
  select coalesce(max(seq), 0) + 1 into v_seq from public.steps where attempt_id = p_attempt;
  if v_seq > 150 then raise exception 'too_many_steps'; end if;
  return v_seq;
end $$;

create function public.take_reading(p_attempt uuid, p_mode text, p_red text, p_black text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_seq int := private.next_step(p_attempt);
  v_key text := concat_ws(' ', p_mode, p_red, p_black);
  v_readings jsonb;
  v_trace jsonb;
begin
  select b.readings, b.traces -> p_red into v_readings, v_trace
    from public.attempts a join public.boards b on b.id = a.board_id where a.id = p_attempt;
  if not v_readings ? v_key then raise exception 'bad_probe'; end if;
  insert into public.steps (attempt_id, seq, kind, mode, red, black, value)
    values (p_attempt, v_seq, 'reading', p_mode, p_red, p_black, (v_readings ->> v_key)::double precision);
  return jsonb_build_object('seq', v_seq, 'value', v_readings -> v_key, 'trace', v_trace);
end $$;

create function public.submit_answer(p_attempt uuid, p_part text, p_kind text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_seq int := private.next_step(p_attempt);
  v_correct boolean;
begin
  select b.accepted ? concat_ws(' ', p_part, p_kind) into v_correct
    from public.attempts a join public.boards b on b.id = a.board_id where a.id = p_attempt;
  insert into public.steps (attempt_id, seq, kind, part, fault_kind, correct)
    values (p_attempt, v_seq, 'answer', p_part, p_kind, v_correct);
  if v_correct then update public.attempts set finished_at = now() where id = p_attempt; end if;
  return v_correct;
end $$;

revoke execute on all functions in schema public, private from public;
grant execute on function public.open_board(text), public.start_attempt(text, text),
  public.take_reading(uuid, text, text, text), public.submit_answer(uuid, text, text) to anon, authenticated;
grant execute on function public.limit_boards() to authenticated;
