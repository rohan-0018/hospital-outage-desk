alter table public.events add column owner_label text;

create function private.capture_event_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.events e
    set owner_label=(select m.label from public.members m
      where m.drill_id=new.drill_id and m.user_id=new.owner)
    where e.drill_id=new.drill_id and e.pair_id=new.id and e.revision=new.revision;
  return new;
end $$;
create trigger capture_event_owner before update on public.pairs for each row
  execute function private.capture_event_owner();

create function private.expire_drills() returns void
language sql security definer set search_path = '' as $$
  delete from public.drills where expires_at <= now();
$$;
revoke all on function private.expire_drills() from public,anon,authenticated;

do $$
begin
  if exists(select 1 from pg_available_extensions where name='pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('outage-desk-expire-drills','17 * * * *','select private.expire_drills()');
  end if;
end $$;
