-- Closes gaps found in review. Students call these functions directly, so nothing about the arguments is trusted.

-- Stops new rows well before the free plan's 1 GB, at which Amplify would pause the whole backend.
create function private.check_room() returns void language plpgsql set search_path = '' as $$
begin
  if pg_catalog.pg_database_size(pg_catalog.current_database()) > 800 * 1024 * 1024 then
    raise exception 'no_room';
  end if;
end $$;

-- The lock makes one owner's inserts take turns, so the count is right even when they arrive together.
create or replace function public.limit_boards() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(coalesce(new.owner_id, ''), 0));
  if (select count(*) from public.boards where owner_id = new.owner_id) >= 50 then
    raise exception 'too_many_boards';
  end if;
  perform private.check_room();
  return new;
end $$;

create or replace function public.start_attempt(p_code text, p_student text) returns uuid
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
    -- An example board never fills up: old attempts go first, so nobody can lock others out of it.
    delete from public.attempts where board_id = v_board.id and (started_at < now() - interval '1 day'
      or id in (select id from public.attempts where board_id = v_board.id order by started_at desc offset 499));
  end if;
  -- A whole class can start together. A script cannot fill the board in a second.
  if (select count(*) from public.attempts where board_id = v_board.id and started_at > now() - interval '1 minute') >= 60 then
    raise exception 'too_fast';
  end if;
  if (select count(*) from public.attempts where board_id = v_board.id) >= (case when v_board.owner_id is null then 500 else 200 end)
    or (select count(*) from public.attempts a join public.boards b on b.id = a.board_id where b.owner_id = v_board.owner_id) >= 1000 then
    raise exception 'board_full';
  end if;
  perform private.check_room();
  insert into public.attempts (board_id, student) values (v_board.id, btrim(p_student)) returning id into v_id;
  return v_id;
end $$;

-- The key is built from three words, so each must be exactly one word.
create function private.one_word(p text) returns boolean language sql immutable set search_path = ''
  as $$ select coalesce(p ~ '^[A-Za-z0-9_-]{1,20}$', false) $$;

create or replace function public.take_reading(p_attempt uuid, p_mode text, p_red text, p_black text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_seq int := private.next_step(p_attempt);
  v_key text := concat_ws(' ', p_mode, p_red, p_black);
  v_readings jsonb;
  v_trace jsonb;
begin
  if not (private.one_word(p_mode) and private.one_word(p_red) and private.one_word(p_black)) then
    raise exception 'bad_probe';
  end if;
  select b.readings, b.traces -> p_red into v_readings, v_trace
    from public.attempts a join public.boards b on b.id = a.board_id where a.id = p_attempt;
  if not v_readings ? v_key then raise exception 'bad_probe'; end if;
  insert into public.steps (attempt_id, seq, kind, mode, red, black, value)
    values (p_attempt, v_seq, 'reading', p_mode, p_red, p_black, (v_readings ->> v_key)::double precision);
  -- The scope shows a signal only while the board has power.
  return jsonb_build_object('seq', v_seq, 'value', v_readings -> v_key, 'trace', case when p_mode in ('dcv', 'acv') then v_trace end);
end $$;

create or replace function public.submit_answer(p_attempt uuid, p_part text, p_kind text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_seq int := private.next_step(p_attempt);
  v_correct boolean;
begin
  if not (private.one_word(p_part) and private.one_word(p_kind)) then raise exception 'bad_answer'; end if;
  select b.accepted ? concat_ws(' ', p_part, p_kind) into v_correct
    from public.attempts a join public.boards b on b.id = a.board_id where a.id = p_attempt;
  insert into public.steps (attempt_id, seq, kind, part, fault_kind, correct)
    values (p_attempt, v_seq, 'answer', p_part, p_kind, v_correct);
  if v_correct then update public.attempts set finished_at = now() where id = p_attempt; end if;
  return v_correct;
end $$;

-- A step is either a whole reading or a whole answer.
alter table public.steps add constraint whole_step check (
  (kind = 'reading' and mode is not null and red is not null and black is not null) or
  (kind = 'answer' and part is not null and fault_kind is not null and correct is not null));

revoke execute on all functions in schema private from public;
revoke execute on function public.limit_boards() from public, authenticated;

-- A board for anyone who wants to try sharing without a code from a teacher.
insert into public.boards (code, owner_id, circuit_id, title, complaint, fault, accepted, readings, traces, lit)
select 'TRYBOARD', null, b.circuit_id, b.title, b.complaint, b.fault, b.accepted, b.readings, b.traces, b.lit
from jsonb_populate_record(null::public.boards, $seed${"circuit_id":"lamp-driver","title":"The lamp never lights","complaint":"The supply is good, but the lamp stays dark.","fault":{"part":"R2","kind":"open"},"accepted":["R2 open"],"readings":{"dcv vcc vcc":0,"dcv vcc base":4.339,"dcv vcc a":3.613,"dcv vcc col":4.989,"dcv vcc gnd":5,"dcv base vcc":-4.339,"dcv base base":0,"dcv base a":0.000663,"dcv base col":0.6504,"dcv base gnd":0.6608,"dcv a vcc":-3.613,"dcv a base":-0.000663,"dcv a a":0,"dcv a col":-0.00001042,"dcv a gnd":4.995e-8,"dcv col vcc":-4.989,"dcv col base":-0.6504,"dcv col a":0.00001042,"dcv col col":0,"dcv col gnd":0.01048,"dcv gnd vcc":-5,"dcv gnd base":-0.6608,"dcv gnd a":-4.995e-8,"dcv gnd col":-0.01048,"dcv gnd gnd":0,"acv vcc vcc":0,"acv vcc base":0,"acv vcc a":0,"acv vcc col":0,"acv vcc gnd":0,"acv base vcc":0,"acv base base":0,"acv base a":0,"acv base col":0,"acv base gnd":0,"acv a vcc":0,"acv a base":0,"acv a a":0,"acv a col":0,"acv a gnd":0,"acv col vcc":0,"acv col base":0,"acv col a":0,"acv col col":0,"acv col gnd":0,"acv gnd vcc":0,"acv gnd base":0,"acv gnd a":0,"acv gnd col":0,"acv gnd gnd":0,"ohm vcc vcc":0,"ohm vcc base":10000,"ohm vcc a":null,"ohm vcc col":null,"ohm vcc gnd":null,"ohm base vcc":10000,"ohm base base":0,"ohm base a":null,"ohm base col":null,"ohm base gnd":null,"ohm a vcc":null,"ohm a base":null,"ohm a a":0,"ohm a col":null,"ohm a gnd":null,"ohm col vcc":null,"ohm col base":null,"ohm col a":null,"ohm col col":0,"ohm col gnd":null,"ohm gnd vcc":null,"ohm gnd base":null,"ohm gnd a":null,"ohm gnd col":null,"ohm gnd gnd":0,"diode vcc vcc":0,"diode vcc base":2.5,"diode vcc a":null,"diode vcc col":null,"diode vcc gnd":null,"diode base vcc":2.5,"diode base base":0,"diode base a":null,"diode base col":0.6761,"diode base gnd":0.6862,"diode a vcc":null,"diode a base":null,"diode a a":0,"diode a col":1.761,"diode a gnd":null,"diode col vcc":null,"diode col base":null,"diode col a":null,"diode col col":0,"diode col gnd":null,"diode gnd vcc":null,"diode gnd base":null,"diode gnd a":null,"diode gnd col":null,"diode gnd gnd":0,"beep vcc vcc":0,"beep vcc base":10000,"beep vcc a":null,"beep vcc col":null,"beep vcc gnd":null,"beep base vcc":10000,"beep base base":0,"beep base a":null,"beep base col":null,"beep base gnd":null,"beep a vcc":null,"beep a base":null,"beep a a":0,"beep a col":null,"beep a gnd":null,"beep col vcc":null,"beep col base":null,"beep col a":null,"beep col col":0,"beep col gnd":null,"beep gnd vcc":null,"beep gnd base":null,"beep gnd a":null,"beep gnd col":null,"beep gnd gnd":0},"traces":{},"lit":[]}$seed$::jsonb) b;
