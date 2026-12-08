CREATE OR REPLACE FUNCTION public.admin_save_catalog(_value jsonb)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF _value IS NULL OR jsonb_typeof(_value) <> 'object' OR jsonb_typeof(_value->'plans') <> 'array' THEN RETURN 'invalid'; END IF;
  INSERT INTO public.app_configuration(key,value,updated_at,updated_by) VALUES('catalog',_value,now(),auth.uid())
  ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now(),updated_by=auth.uid();
  INSERT INTO public.admin_audit(actor_id,action,target) VALUES(auth.uid(),'catalog','catalog');
  RETURN 'saved';
END $$;
REVOKE ALL ON FUNCTION public.admin_save_catalog(jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_save_catalog(jsonb) TO authenticated;