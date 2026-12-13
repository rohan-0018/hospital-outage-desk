alter table public.drills add column scenario text check (scenario = 'evening_handoff');

create function public.start_evening_handoff() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  d uuid := public.new_drill();
  item uuid;
  parent uuid;
  responder_a uuid := gen_random_uuid();
  responder_b uuid := gen_random_uuid();
  seeded_at timestamptz := statement_timestamp();
  fixture record;
begin
  update public.drills set scenario='evening_handoff' where id=d;
  insert into public.members(drill_id,user_id,role,label) values
    (d,responder_a,'responder','Responder A'), (d,responder_b,'responder','Responder B');

  item := public.report_outage(d,'Evening shift handoff','Bedside phones','Phones','Alder Ward',
    'Alder Ward reports that bedside phones cannot dial out.');
  select incident_id into parent from public.pairs where drill_id=d and id=item;
  update public.incidents set created_at=seeded_at - interval '4 hours' where drill_id=d and id=parent;
  update public.events set recorded_at=seeded_at - interval '4 hours' where drill_id=d and pair_id=item;

  for fixture in select * from (values
    ('Scheduling terminals','IT/network','Birch Ward',responder_a,'Responder A','In progress',
      'Birch Ward cannot open the schedule on its terminals.',
      'Still tracing the terminal connection fault.'),
    ('Pharmacy lift','Lifts','Pharmacy',responder_b,'Responder B','Awaiting ward verification',
      'Pharmacy reports its lift is unavailable.',
      'Repair is ready. Pharmacy staff should check local lift service.'),
    ('Lab network','IT/network','Lab',responder_a,'Responder A','Verified',
      'Lab terminals cannot reach the scheduling service.',
      'Network repair is ready. Lab staff should check a local terminal.')
  ) as f(service,category,place,responder,label,status,report_note,update_note)
  loop
    item := public.add_outage_pair(d,parent,fixture.service,fixture.category,fixture.place,fixture.report_note);
    update public.events set recorded_at=seeded_at - interval '30 minutes' where drill_id=d and pair_id=item;
    insert into public.events(drill_id,pair_id,revision,actor,action,note,previous_status,status,recorded_at,owner_label)
      values
      (d,item,2,'Desk coordinator','assign','Assigned for repair.','Reported','Assigned',seeded_at - interval '25 minutes',fixture.label),
      (d,item,3,fixture.label,'acknowledge','Accepted the repair.','Assigned','In progress',seeded_at - interval '23 minutes',fixture.label),
      (d,item,4,fixture.label,case when fixture.status='In progress' then 'update' else 'ready' end,
        fixture.update_note,'In progress',case when fixture.status='In progress' then 'In progress' else 'Awaiting ward verification' end,
        seeded_at - interval '8 minutes',fixture.label);
    if fixture.status='Verified' then
      insert into public.events(drill_id,pair_id,revision,actor,action,note,previous_status,status,recorded_at,owner_label)
        values (d,item,5,'Lab staff','pass','Opened the schedule successfully on a local terminal.',
          'Awaiting ward verification','Verified',seeded_at - interval '4 minutes',fixture.label);
    end if;
    update public.pairs set owner=fixture.responder,status=fixture.status,revision=case when fixture.status='Verified' then 5 else 4 end
      where drill_id=d and id=item;
  end loop;
  return d;
end $$;

revoke all on function public.start_evening_handoff() from public,anon;
grant execute on function public.start_evening_handoff() to authenticated;

create or replace function public.drill_snapshot(d uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'scenario',drill.scenario,
    'drill_started_at',drill.expires_at - interval '24 hours',
    'read_at',statement_timestamp(),
    'member',to_jsonb(m),
    'pairs',coalesce((select jsonb_agg(p order by p.service,p.id) from public.pairs p where p.drill_id=d),'[]'),
    'incidents',coalesce((select jsonb_agg(i order by i.created_at,i.id) from public.incidents i where i.drill_id=d),'[]'),
    'events',coalesce((select jsonb_agg(e order by e.revision desc,e.pair_id) from public.events e where e.drill_id=d),'[]'),
    'people',coalesce((select jsonb_agg(p order by p.label) from public.drill_people(d) p),'[]')
  ) from public.members m join public.drills drill on drill.id=m.drill_id where m.drill_id=d and m.user_id=auth.uid();
$$;
