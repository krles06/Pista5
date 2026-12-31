-- Goles y tarjetas de cada jugador en cada partido.
-- Se puede ejecutar más de una vez. Aplicar ANTES de publicar la web que los usa.
BEGIN;

ALTER TABLE public.partido_jugadores
  ADD COLUMN IF NOT EXISTS goles integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS amarillas integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rojas integer NOT NULL DEFAULT 0;

ALTER TABLE public.partido_jugadores DROP CONSTRAINT IF EXISTS partido_jugadores_estadisticas_validas;
ALTER TABLE public.partido_jugadores ADD CONSTRAINT partido_jugadores_estadisticas_validas
  CHECK (goles BETWEEN 0 AND 99 AND amarillas BETWEEN 0 AND 2 AND rojas BETWEEN 0 AND 1);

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

  INSERT INTO public.partido_jugadores (id_partido, id_jugador, es_titular, minutos_jugados, goles, amarillas, rojas)
  SELECT r.id, (a->>'id_jugador')::uuid, COALESCE((a->>'es_titular')::boolean, false), COALESCE((a->>'minutos_jugados')::int, 0),
         COALESCE((a->>'goles')::int, 0), COALESCE((a->>'amarillas')::int, 0), COALESCE((a->>'rojas')::int, 0)
  FROM jsonb_array_elements(p_alineacion) AS a;
  RETURN r;
END $$;

COMMIT;
