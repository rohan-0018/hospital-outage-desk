-- The fixture is copied into each drill by start_seeded_drill().
-- Confirm that migrations installed the fixture factory without creating shared incidents.
do $$
begin
  if to_regprocedure('public.start_seeded_drill()') is null then
    raise exception 'The isolated fictional drill fixture is missing';
  end if;
end $$;
