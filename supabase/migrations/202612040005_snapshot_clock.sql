-- Drills expire exactly 24 hours after creation. Both timestamps use the database clock.
create or replace function public.drill_snapshot(d uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'drill_started_at',drill.expires_at - interval '24 hours',
    'read_at',statement_timestamp(),
    'member',to_jsonb(m),
    'pairs',coalesce((select jsonb_agg(p order by p.service,p.id) from public.pairs p where p.drill_id=d),'[]'),
    'incidents',coalesce((select jsonb_agg(i order by i.created_at,i.id) from public.incidents i where i.drill_id=d),'[]'),
    'events',coalesce((select jsonb_agg(e order by e.revision desc,e.pair_id) from public.events e where e.drill_id=d),'[]'),
    'people',coalesce((select jsonb_agg(p order by p.label) from public.drill_people(d) p),'[]')
  ) from public.members m join public.drills drill on drill.id=m.drill_id where m.drill_id=d and m.user_id=auth.uid();
$$;
