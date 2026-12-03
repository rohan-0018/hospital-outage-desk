create function public.add_outage_pair(d uuid, parent uuid, service text, category text, place text, note text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor public.members; item uuid;
begin
  select * into actor from public.members where drill_id=d and user_id=auth.uid();
  if not private.active_member(d) or actor.role is distinct from 'coordinator' then
    raise exception 'Coordinator access required';
  end if;
  if not exists(select 1 from public.incidents where drill_id=d and id=parent) then
    raise exception 'Incident is unavailable';
  end if;
  if coalesce(length(trim(note)),0) not between 1 and 1000 then raise exception 'Describe the outage'; end if;
  insert into public.pairs(drill_id,incident_id,service,category,location)
    values(d,parent,trim(service),category,place) returning id into item;
  insert into public.events(drill_id,pair_id,revision,actor,action,note,status)
    values(d,item,1,actor.label,'report',trim(note),'Reported');
  return item;
end $$;

create function public.start_seeded_drill() returns uuid
language plpgsql security definer set search_path = '' as $$
declare d uuid; item uuid; parent uuid;
begin
  d := public.new_drill();
  item := public.report_outage(d,'Morning service interruption','Lab network','IT/network','Lab',
    'Fictional lab terminal cannot reach the network.');
  select incident_id into parent from public.pairs where drill_id=d and id=item;
  perform public.add_outage_pair(d,parent,'Pharmacy lift','Lifts','Pharmacy',
    'The fictional pharmacy lift was reported unavailable.');
  return d;
end $$;

create function public.drill_snapshot(d uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'member',to_jsonb(m),
    'pairs',coalesce((select jsonb_agg(p order by p.service,p.id) from public.pairs p where p.drill_id=d),'[]'),
    'incidents',coalesce((select jsonb_agg(i order by i.created_at,i.id) from public.incidents i where i.drill_id=d),'[]'),
    'events',coalesce((select jsonb_agg(e order by e.revision desc,e.pair_id) from public.events e where e.drill_id=d),'[]'),
    'people',coalesce((select jsonb_agg(p order by p.label) from public.drill_people(d) p),'[]')
  ) from public.members m where m.drill_id=d and m.user_id=auth.uid();
$$;

revoke all on function public.add_outage_pair(uuid,uuid,text,text,text,text),
  public.start_seeded_drill(), public.drill_snapshot(uuid) from public,anon;
grant execute on function public.add_outage_pair(uuid,uuid,text,text,text,text),
  public.start_seeded_drill(), public.drill_snapshot(uuid) to authenticated;
