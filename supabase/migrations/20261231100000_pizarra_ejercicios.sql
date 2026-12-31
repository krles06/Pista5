-- Dibujo de la pizarra táctica de cada ejercicio (null = sin dibujo).
-- Aplicar ANTES de publicar la versión de la web que lo usa. Se puede ejecutar más de una vez.
ALTER TABLE public.ejercicios ADD COLUMN IF NOT EXISTS pizarra jsonb;

ALTER TABLE public.ejercicios DROP CONSTRAINT IF EXISTS ejercicios_pizarra_valida;
ALTER TABLE public.ejercicios ADD CONSTRAINT ejercicios_pizarra_valida
  CHECK (pizarra IS NULL OR (jsonb_typeof(pizarra) = 'object' AND octet_length(pizarra::text) <= 65536));
