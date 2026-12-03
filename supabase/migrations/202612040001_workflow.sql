create schema private;
create table public.drills (
  id uuid primary key default gen_random_uuid(),
  creator uuid not null,
  expires_at timestamptz not null default (now() + interval '24 hours')
);
create table public.members (
  drill_id uuid references drills on delete cascade,
  user_id uuid not null,
  role text not null check (role in ('coordinator','responder','ward')),
  location text,
  label text not null,
  primary key (drill_id,user_id),
  check ((role = 'ward') = (location is not null))
);
create table public.incidents (
  drill_id uuid references drills on delete cascade,
  id uuid default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 120),
  created_at timestamptz not null default now(),
  primary key (drill_id,id)
);
create table public.pairs (
  drill_id uuid not null,
  id uuid default gen_random_uuid(),
  incident_id uuid not null,
  service text not null check (length(trim(service)) between 1 and 100),
  category text not null check (category in
    ('Power','Water','Medical gases','Suction','Lifts','HVAC','IT/network','Phones','Equipment','Other')),
  location text not null check (location in ('Lab','Pharmacy','Alder Ward','Birch Ward','Cedar Ward')),
  owner uuid,
  status text not null default 'Reported' check (status in
    ('Reported','Assigned','In progress','Awaiting ward verification','Verified')),
  revision integer not null default 1,
  primary key (drill_id,id),
  foreign key (drill_id,incident_id) references incidents on delete cascade,
  foreign key (drill_id,owner) references members,
  check ((status = 'Reported') = (owner is null))
);
create unique index one_service_location on pairs (drill_id,incident_id,lower(service),location);
create table public.events (
  drill_id uuid not null,
  pair_id uuid not null,
  revision integer not null,
  actor text not null,
  action text not null,
  note text not null,
  previous_status text,
  status text not null,
  recorded_at timestamptz not null default clock_timestamp(),
  primary key (drill_id,pair_id,revision),
  foreign key (drill_id,pair_id) references pairs on delete cascade
);
create table private.invites (
  token_hash bytea primary key,
  drill_id uuid not null references drills on delete cascade,
  role text not null,
  location text,
  expires_at timestamptz not null default (now() + interval '15 minutes')
);

create function private.active_member(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.members m join public.drills d on d.id=m.drill_id
    where m.drill_id=target and m.user_id=auth.uid() and d.expires_at>now());
$$;
create function private.visible_pair(target uuid, place text, assigned uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.active_member(target) and exists(select 1 from public.members m
    where m.drill_id=target and m.user_id=auth.uid()
      and (m.role='coordinator' or (m.role='ward' and m.location=place)
        or (m.role='responder' and m.user_id=assigned)));
$$;

alter table drills enable row level security;
alter table members enable row level security;
alter table incidents enable row level security;
alter table pairs enable row level security;
alter table events enable row level security;
create policy drill_read on drills for select to authenticated using (private.active_member(id));
create policy member_read on members for select to authenticated
  using (user_id=auth.uid() and private.active_member(drill_id));
create policy pair_read on pairs for select to authenticated
  using (private.visible_pair(drill_id,location,owner));
create policy incident_read on incidents for select to authenticated
  using (exists(select 1 from pairs p where p.drill_id=incidents.drill_id and p.incident_id=incidents.id));
create policy event_read on events for select to authenticated
  using (exists(select 1 from pairs p where p.drill_id=events.drill_id and p.id=events.pair_id));

revoke all on drills,members,incidents,pairs,events from public,anon,authenticated;
grant select on drills,members,incidents,pairs,events to authenticated;

create function public.new_drill() returns uuid
language plpgsql security definer set search_path = '' as $$
declare d uuid; u uuid := auth.uid();
begin
  if u is null then raise exception 'Sign in first'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  if (select count(*) from public.drills where creator=u and expires_at>now()) >= 5 then
    raise exception 'Active drill limit reached';
  end if;
  insert into public.drills(creator) values(u) returning id into d;
  insert into public.members values(d,u,'coordinator',null,'Desk coordinator');
  return d;
end $$;

create function public.make_invite(d uuid, staff_role text, place text) returns text
language plpgsql security definer set search_path = '' as $$
declare token text := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');
begin
  if not private.active_member(d) or not exists(select 1 from public.members
    where drill_id=d and user_id=auth.uid() and role='coordinator') then
    raise exception 'Coordinator access required';
  end if;
  if staff_role is null or staff_role not in ('ward','responder')
    or (staff_role='ward' and (place is null or place not in ('Lab','Pharmacy','Alder Ward','Birch Ward','Cedar Ward')))
    or (staff_role='responder' and place is not null) then raise exception 'Invalid invitation scope'; end if;
  delete from private.invites where drill_id=d and expires_at<=now();
  if (select count(*) from private.invites where drill_id=d)>=30 then raise exception 'Invite limit reached'; end if;
  insert into private.invites(token_hash,drill_id,role,location)
    values(sha256(convert_to(token,'UTF8')),d,staff_role,place);
  return token;
end $$;

create function public.accept_invite(token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare invite private.invites; u uuid := auth.uid();
begin
  if u is null then raise exception 'Sign in first'; end if;
  delete from private.invites i using public.drills d
    where i.token_hash=sha256(convert_to(token,'UTF8')) and i.drill_id=d.id
      and i.expires_at>now() and d.expires_at>now() returning i.* into invite;
  if not found then raise exception 'Invitation is expired, used, or unknown'; end if;
  insert into public.members values(invite.drill_id,u,invite.role,invite.location,
    case when invite.role='ward' then invite.location || ' staff'
      else 'Responder ' || left(u::text,8) end);
  return invite.drill_id;
end $$;

create function public.drill_people(d uuid) returns table(user_id uuid,label text)
language sql stable security definer set search_path = '' as $$
  select m.user_id,m.label from public.members m
  where m.drill_id=d and m.role='responder' and private.active_member(d)
    and (exists(select 1 from public.members a where a.drill_id=d and a.user_id=auth.uid() and a.role='coordinator')
      or exists(select 1 from public.pairs p where p.drill_id=d and p.owner=m.user_id
        and private.visible_pair(d,p.location,p.owner)));
$$;

create function public.report_outage(d uuid, title text, service text, category text, place text, note text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor public.members; parent uuid; item uuid;
begin
  select * into actor from public.members where drill_id=d and user_id=auth.uid();
  if not private.active_member(d) or not coalesce(actor.role='coordinator'
    or (actor.role='ward' and actor.location=place),false) then raise exception 'Reporting access denied'; end if;
  if coalesce(length(trim(note)),0) not between 1 and 1000 then raise exception 'Describe the outage'; end if;
  insert into public.incidents(drill_id,title) values(d,trim(title)) returning id into parent;
  insert into public.pairs(drill_id,incident_id,service,category,location)
    values(d,parent,trim(service),category,place) returning id into item;
  insert into public.events(drill_id,pair_id,revision,actor,action,note,status)
    values(d,item,1,actor.label,'report',trim(note),'Reported');
  return item;
end $$;

create function public.change_pair(d uuid, item uuid, expected integer, operation text, note text, assigned uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare actor public.members; pair public.pairs; next_status text; next_owner uuid;
begin
  select * into actor from public.members where drill_id=d and user_id=auth.uid();
  select * into pair from public.pairs where drill_id=d and id=item for update;
  if not found or not private.visible_pair(d,pair.location,pair.owner) then raise exception 'Pair access denied'; end if;
  if expected is distinct from pair.revision then raise exception 'Record changed. Refresh and try again'; end if;
  if coalesce(length(trim(note)),0) not between 1 and 1000 then raise exception 'An update is required'; end if;
  next_owner := pair.owner;
  if operation='assign' and actor.role='coordinator' and pair.status<>'Verified'
      and assigned is distinct from pair.owner
      and exists(select 1 from public.members where drill_id=d and user_id=assigned and role='responder') then
    next_status := 'Assigned'; next_owner := assigned;
  elsif actor.role='responder' and pair.owner=actor.user_id then
    if operation='acknowledge' and pair.status='Assigned' then next_status := 'In progress';
    elsif operation='update' and pair.status='In progress' then next_status := 'In progress';
    elsif operation='ready' and pair.status='In progress' then next_status := 'Awaiting ward verification';
    end if;
  elsif actor.role='ward' and actor.location=pair.location and pair.status='Awaiting ward verification' then
    if operation='pass' then next_status := 'Verified';
    elsif operation='fail' then next_status := 'In progress'; end if;
  elsif operation='reopen' and pair.status='Verified' and (actor.role='coordinator' or
      (actor.role='ward' and actor.location=pair.location)) then next_status := 'In progress';
  end if;
  if next_status is null then raise exception 'Action is not permitted for this role and status'; end if;
  insert into public.events(drill_id,pair_id,revision,actor,action,note,previous_status,status)
    values(d,item,pair.revision+1,actor.label,operation,trim(note),pair.status,next_status);
  update public.pairs set status=next_status,owner=next_owner,revision=pair.revision+1 where drill_id=d and id=item;
end $$;

create function private.signal_drill() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb,'refresh','drill:' || new.drill_id::text,true);
  return new;
end $$;
create trigger pair_signal after insert or update on pairs for each row execute function private.signal_drill();
create trigger membership_signal after insert on members for each row execute function private.signal_drill();
create policy drill_signals on realtime.messages for select to authenticated using (
  extension='broadcast' and exists(select 1 from public.members m
    where m.user_id=auth.uid() and realtime.topic()='drill:' || m.drill_id::text)
);

revoke all on function public.new_drill(), public.make_invite(uuid,text,text),
  public.accept_invite(text), public.drill_people(uuid),
  public.report_outage(uuid,text,text,text,text,text),
  public.change_pair(uuid,uuid,integer,text,text,uuid) from public,anon;
grant execute on function public.new_drill(), public.make_invite(uuid,text,text),
  public.accept_invite(text), public.drill_people(uuid),
  public.report_outage(uuid,text,text,text,text,text),
  public.change_pair(uuid,uuid,integer,text,text,uuid) to authenticated;
