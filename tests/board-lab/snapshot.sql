SET TIME ZONE 'UTC';
SELECT json_build_object(
  'rows', json_build_array(
    (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)), '[]'::jsonb) FROM public.users t),
    (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)), '[]'::jsonb) FROM public.projects t),
    (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)), '[]'::jsonb) FROM public.memberships t),
    (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)), '[]'::jsonb) FROM public.check_templates t),
    (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)), '[]'::jsonb) FROM public.candidates t),
    (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)), '[]'::jsonb) FROM public.candidate_checks t),
    (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)), '[]'::jsonb) FROM public.defects t),
    (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)), '[]'::jsonb) FROM public.approvals t),
    (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)), '[]'::jsonb) FROM public.audit_events t)),
  'indexes', (SELECT json_agg(indexdef ORDER BY indexname) FROM pg_indexes WHERE schemaname='public'),
  'triggers', (SELECT json_agg(pg_get_triggerdef(oid) ORDER BY tgname) FROM pg_trigger
               WHERE tgrelid='public.audit_events'::regclass AND NOT tgisinternal),
  'history', (SELECT json_agg(h ORDER BY id) FROM public.lab_history h),
  'columns', (SELECT json_agg(json_build_array(table_name,column_name,data_type,is_nullable,column_default,generation_expression,is_identity)
                     ORDER BY table_name,ordinal_position)
              FROM information_schema.columns WHERE table_schema='public'),
  'constraints', (SELECT json_agg(json_build_array(c.relname,k.conname,pg_get_constraintdef(k.oid))
                       ORDER BY c.relname,k.conname)
                  FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid
                  WHERE c.relnamespace='public'::regnamespace),
  'relations', (SELECT json_agg(json_build_array(relname,relkind,pg_get_userbyid(relowner)) ORDER BY relname)
                FROM pg_class WHERE relnamespace='public'::regnamespace),
  'sequences', (SELECT json_agg(json_build_array(sequencename,last_value) ORDER BY sequencename)
                FROM pg_sequences WHERE schemaname='public')
);
