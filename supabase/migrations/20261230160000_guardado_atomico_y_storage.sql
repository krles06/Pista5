-- Se puede ejecutar más de una vez. Aplicar ANTES de publicar la versión de la app que usa las funciones guardar_*.
BEGIN;

-- 1. Storage: carpeta de fotos de jugadores e imágenes de ejercicios privadas
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('jugadores-fotos', 'jugadores-fotos', false, 3145728, ARRAY['image/jpeg','image/png','image/webp']),
  ('ejercicios-imagenes', 'ejercicios-imagenes', false, 5242880, ARRAY['image/jpeg','image/png','image/webp','image/gif'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Las URL públicas antiguas dejan de funcionar: se guarda solo la ruta y la app firma la URL
UPDATE public.ejercicios
SET url_imagen = regexp_replace(url_imagen, '^https?://[^/]+/storage/v1/object/public/ejercicios-imagenes/', ''),
    fichero_imagen = regexp_replace(fichero_imagen, '^https?://[^/]+/storage/v1/object/public/ejercicios-imagenes/', '')
WHERE url_imagen LIKE '%/storage/v1/object/public/ejercicios-imagenes/%'
   OR fichero_imagen LIKE '%/storage/v1/object/public/ejercicios-imagenes/%';

DROP POLICY IF EXISTS "Images are publicly readable" ON storage.objects;
DROP POLICY IF EXISTS "Coaches can read their own ejercicio images" ON storage.objects;
-- Imágenes propias, o las que usa un ejercicio propio (hay ejercicios copiados entre entrenadores)
CREATE POLICY "Coaches can read their own ejercicio images" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'ejercicios-imagenes'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM public.ejercicios e
      WHERE e.coach_id = auth.uid() AND e.url_imagen = objects.name
    )
  )
);

DROP POLICY IF EXISTS "Coaches can read their own jugador photos" ON storage.objects;
CREATE POLICY "Coaches can read their own jugador photos" ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'jugadores-fotos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Coaches can upload jugador photos" ON storage.objects;
CREATE POLICY "Coaches can upload jugador photos" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'jugadores-fotos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Coaches can update jugador photos" ON storage.objects;
CREATE POLICY "Coaches can update jugador photos" ON storage.objects
FOR UPDATE TO authenticated
USING (bucket_id = 'jugadores-fotos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Coaches can delete jugador photos" ON storage.objects;
CREATE POLICY "Coaches can delete jugador photos" ON storage.objects
FOR DELETE TO authenticated
USING (bucket_id = 'jugadores-fotos' AND (storage.foldername(name))[1] = auth.uid()::text);

-- 2. Jugadores: mismo nombre permitido si cambian los apellidos
ALTER TABLE public.jugadores DROP CONSTRAINT IF EXISTS unique_jugador_temporada;
CREATE UNIQUE INDEX IF NOT EXISTS unique_jugador_temporada_apellidos
  ON public.jugadores (id_temporada, nombre, COALESCE(apellidos, ''));

-- 3. Guardado atómico: si algo falla no se pierde lo anterior.
--    SECURITY INVOKER: se siguen aplicando las políticas RLS del entrenador.
CREATE OR REPLACE FUNCTION public.guardar_sesion(p_id uuid, p_sesion jsonb, p_ejercicios jsonb)
RETURNS public.sesiones LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  s public.sesiones := jsonb_populate_record(NULL::public.sesiones, p_sesion);
  r public.sesiones;
BEGIN
  IF p_id IS NULL THEN
    INSERT INTO public.sesiones (coach_id, id_temporada, id_microciclo, fecha, lugar, objetivos, material, observaciones, feedback_tactico)
    VALUES (auth.uid(), s.id_temporada, s.id_microciclo, s.fecha, s.lugar, s.objetivos, s.material, s.observaciones, s.feedback_tactico)
    RETURNING * INTO r;
  ELSE
    UPDATE public.sesiones SET
      id_temporada = s.id_temporada, id_microciclo = s.id_microciclo, fecha = s.fecha, lugar = s.lugar,
      objetivos = s.objetivos, material = s.material, observaciones = s.observaciones,
      feedback_tactico = s.feedback_tactico, updated_at = now()
    WHERE id = p_id AND coach_id = auth.uid()
    RETURNING * INTO r;
    IF NOT FOUND THEN RAISE EXCEPTION 'Sesión no encontrada'; END IF;
    DELETE FROM public.sesiones_ejercicios WHERE id_sesion = p_id;
  END IF;

  INSERT INTO public.sesiones_ejercicios (id_sesion, id_ejercicio, orden, minutos, numero_jugadores, series, notas_sesion)
  SELECT r.id, (e.v->>'id_ejercicio')::uuid, e.ord::int, (e.v->>'minutos')::numeric,
         (e.v->>'numero_jugadores')::int, (e.v->>'series')::int, e.v->>'notas_sesion'
  FROM jsonb_array_elements(p_ejercicios) WITH ORDINALITY AS e(v, ord);
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.guardar_partido(p_id uuid, p_partido jsonb, p_alineacion jsonb)
RETURNS public.calendario LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  p public.calendario := jsonb_populate_record(NULL::public.calendario, p_partido);
  r public.calendario;
BEGIN
  IF p_id IS NULL THEN
    INSERT INTO public.calendario (coach_id, id_temporada, id_microciclo, fecha, rival, condicion, goles_local, goles_visitante, notas_tacticas, tipo_partido)
    VALUES (auth.uid(), p.id_temporada, p.id_microciclo, p.fecha, p.rival, p.condicion, p.goles_local, p.goles_visitante, p.notas_tacticas, p.tipo_partido)
    RETURNING * INTO r;
  ELSE
    UPDATE public.calendario SET
      id_temporada = p.id_temporada, id_microciclo = p.id_microciclo, fecha = p.fecha, rival = p.rival,
      condicion = p.condicion, goles_local = p.goles_local, goles_visitante = p.goles_visitante,
      notas_tacticas = p.notas_tacticas, tipo_partido = p.tipo_partido
    WHERE id = p_id AND coach_id = auth.uid()
    RETURNING * INTO r;
    IF NOT FOUND THEN RAISE EXCEPTION 'Partido no encontrado'; END IF;
    DELETE FROM public.partido_jugadores WHERE id_partido = p_id;
  END IF;

  INSERT INTO public.partido_jugadores (id_partido, id_jugador, es_titular, minutos_jugados)
  SELECT r.id, (a->>'id_jugador')::uuid, COALESCE((a->>'es_titular')::boolean, false), COALESCE((a->>'minutos_jugados')::int, 0)
  FROM jsonb_array_elements(p_alineacion) AS a;
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.guardar_asistencia(p_id_sesion uuid, p_asistencia jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  DELETE FROM public.asistencia_sesion WHERE id_sesion = p_id_sesion;
  INSERT INTO public.asistencia_sesion (id_sesion, id_jugador, asistio, rpe, observaciones)
  SELECT p_id_sesion, (a->>'id_jugador')::uuid, (a->>'asistio')::boolean, (a->>'rpe')::int, a->>'observaciones'
  FROM jsonb_array_elements(p_asistencia) AS a;
END $$;

REVOKE ALL ON FUNCTION public.guardar_sesion(uuid, jsonb, jsonb), public.guardar_partido(uuid, jsonb, jsonb), public.guardar_asistencia(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guardar_sesion(uuid, jsonb, jsonb), public.guardar_partido(uuid, jsonb, jsonb), public.guardar_asistencia(uuid, jsonb) TO authenticated;

COMMIT;
