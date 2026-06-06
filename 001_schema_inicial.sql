-- =============================================================
-- MIGRACIÓN 001 — SCHEMA INICIAL
-- Sistema de gestión de listas de precios Cocot
-- Ejecutar en Supabase SQL Editor o con supabase db push
-- =============================================================

-- Extensión para UUIDs (ya viene activa en Supabase, pero por si acaso)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================
-- TABLA: usuarios_perfil
-- Extiende auth.users de Supabase con datos de la aplicación
-- =============================================================

CREATE TABLE IF NOT EXISTS usuarios_perfil (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre      TEXT NOT NULL,
  email       TEXT NOT NULL,
  telefono    TEXT,
  rol         TEXT NOT NULL DEFAULT 'local_solo_lectura'
              CHECK (rol IN ('admin', 'local_solo_lectura', 'vendedora_catalogo')),
  activo      BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE usuarios_perfil IS
  'Perfil de aplicación vinculado a auth.users. El rol determina qué puede ver y hacer cada usuario.';
COMMENT ON COLUMN usuarios_perfil.rol IS
  'admin: acceso total. local_solo_lectura: consulta precios. vendedora_catalogo: solo catálogo activo.';

-- =============================================================
-- TABLA: listas_precio
-- Cada importación de Excel o PDF genera una lista
-- =============================================================

CREATE TABLE IF NOT EXISTS listas_precio (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proveedor       TEXT NOT NULL DEFAULT 'Cocot',
  nombre          TEXT NOT NULL,
  -- Tipo de lista: afecta las reglas de vigencia y visibilidad
  tipo            TEXT NOT NULL
                  CHECK (tipo IN ('normal', 'especial', 'mayorista', 'oportunidad')),
  fecha_vigencia  DATE NOT NULL,
  fecha_carga     TIMESTAMPTZ NOT NULL DEFAULT now(),
  archivo_origen  TEXT,
  -- Estado: solo 'vigente' se muestra por defecto; las anteriores pasan a 'historica'
  estado          TEXT NOT NULL DEFAULT 'vigente'
                  CHECK (estado IN ('vigente', 'historica', 'anulada')),
  observaciones   TEXT,
  cargado_por     UUID REFERENCES usuarios_perfil(id) ON DELETE SET NULL,
  -- Condiciones para listas especiales
  condicion_pago  TEXT,
  minimo_compra   TEXT,
  -- Configuración de IVA de esta lista
  iva_incluido    BOOLEAN NOT NULL DEFAULT false,
  factor_iva      NUMERIC(5,4) NOT NULL DEFAULT 1.2100,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE listas_precio IS
  'Cada lista importada. Las de tipo normal desplazan a las anteriores (estado=historica). Las especiales coexisten.';
COMMENT ON COLUMN listas_precio.tipo IS
  'normal: lista estándar Cocot. especial: precios especiales por período. mayorista: lista de venta mayorista. oportunidad: oferta puntual.';
COMMENT ON COLUMN listas_precio.iva_incluido IS
  'Si false, los precios en articulos_precio vienen sin IVA (caso habitual Cocot).';

-- =============================================================
-- TABLA: articulos_precio
-- Cada artículo de cada lista importada
-- =============================================================

CREATE TABLE IF NOT EXISTS articulos_precio (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lista_id              UUID NOT NULL REFERENCES listas_precio(id) ON DELETE CASCADE,
  -- Código: SIEMPRE texto. Nunca castear a número.
  -- Ejemplos: "7", "420.1", "11812.3", "5600"
  codigo_original       TEXT NOT NULL,
  codigo_normalizado    TEXT NOT NULL,   -- coma→punto, trim, sin espacios
  -- Clasificación
  descripcion           TEXT NOT NULL,
  rubro                 TEXT,            -- sección detectada: "BOXERS", "MEDIAS COCOT INFANTIL", etc.
  linea                 TEXT,            -- sub-línea explícita (ej. "BASICOS", "ANIMAL BLACK")
  -- Características del artículo
  color                 TEXT,
  talle                 TEXT,
  -- Precios en moneda original del archivo (sin IVA salvo que iva_incluido=true en la lista)
  -- Todos los precios en NUMERIC para evitar imprecisión de float
  precio_unidad         NUMERIC(12,2),
  precio_pack           NUMERIC(12,2),
  precio_pack_cantidad  SMALLINT,        -- cuántas unidades trae el pack (ej. 3 para "PACK X 3")
  precio_docena         NUMERIC(12,2),
  precio_sugerido       TEXT,            -- texto original, puede ser "2x3950"
  precio_sugerido_num   NUMERIC(12,2),   -- versión numérica cuando es parseable
  -- Condiciones específicas (especialmente en listas especiales)
  minimo_compra         TEXT,
  condicion_pago        TEXT,
  observaciones         TEXT,
  -- Trazabilidad de la importación
  origen_hoja           TEXT,            -- nombre de la hoja del Excel
  fila_origen           INTEGER,         -- número de fila en el archivo original (base 0)
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE articulos_precio IS
  'Un registro por cada artículo en cada lista importada. El mismo código puede aparecer en múltiples listas.';
COMMENT ON COLUMN articulos_precio.codigo_original IS
  'El código tal cual viene en el archivo. Nunca modificar.';
COMMENT ON COLUMN articulos_precio.codigo_normalizado IS
  'Código para comparar entre listas. Regla: coma→punto, trim, sin espacios. Ej: "11812,3"→"11812.3".';
COMMENT ON COLUMN articulos_precio.precio_sugerido IS
  'Puede venir como texto "2x3950" (pack de 2 a $3950 c/u). Guardar siempre el texto original.';

-- =============================================================
-- TABLA: productos_catalogo  (Etapa 2 — estructura lista desde Etapa 1)
-- =============================================================

CREATE TABLE IF NOT EXISTS productos_catalogo (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo_normalizado  TEXT NOT NULL,
  codigo_original     TEXT NOT NULL,
  nombre_publico      TEXT NOT NULL,
  descripcion_publica TEXT,
  rubro               TEXT,
  linea               TEXT,
  color               TEXT,
  talle               TEXT,
  -- Imágenes almacenadas en Supabase Storage
  imagen_principal    TEXT,             -- path en bucket 'producto-imagenes'
  imagenes_extra      TEXT[] DEFAULT '{}',
  origen_imagen       TEXT CHECK (origen_imagen IN ('manual', 'cocot', 'otro')),
  url_origen          TEXT,             -- URL de donde se capturó la imagen (scraping futuro)
  -- Estado en catálogo
  activo_catalogo     BOOLEAN NOT NULL DEFAULT false,
  destacado           BOOLEAN NOT NULL DEFAULT false,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- TABLA: precios_catalogo  (Etapa 2)
-- =============================================================

CREATE TABLE IF NOT EXISTS precios_catalogo (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  producto_id               UUID NOT NULL REFERENCES productos_catalogo(id) ON DELETE CASCADE,
  lista_precio_id           UUID REFERENCES listas_precio(id) ON DELETE SET NULL,
  precio_costo              NUMERIC(12,2),   -- SOLO admin puede ver
  precio_venta_catalogo     NUMERIC(12,2),
  precio_venta_mayorista    NUMERIC(12,2),
  precio_sugerido_publico   NUMERIC(12,2),
  porcentaje_markup         NUMERIC(6,4),    -- SOLO admin
  vigente_desde             DATE NOT NULL DEFAULT CURRENT_DATE,
  vigente_hasta             DATE,
  activo                    BOOLEAN NOT NULL DEFAULT true,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- TABLA: consultas_whatsapp  (Etapa 2)
-- =============================================================

CREATE TABLE IF NOT EXISTS consultas_whatsapp (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  producto_id      UUID REFERENCES productos_catalogo(id) ON DELETE SET NULL,
  usuario_id       UUID REFERENCES usuarios_perfil(id) ON DELETE SET NULL,
  codigo_producto  TEXT,
  telefono_destino TEXT,
  mensaje          TEXT,
  fecha_consulta   TIMESTAMPTZ NOT NULL DEFAULT now(),
  estado           TEXT NOT NULL DEFAULT 'enviada'
                   CHECK (estado IN ('enviada', 'respondida', 'cancelada'))
);

-- =============================================================
-- TABLA: log_importaciones
-- Registro de cada importación con estadísticas y errores
-- =============================================================

CREATE TABLE IF NOT EXISTS log_importaciones (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lista_id         UUID REFERENCES listas_precio(id) ON DELETE SET NULL,
  usuario_id       UUID REFERENCES usuarios_perfil(id) ON DELETE SET NULL,
  archivo_nombre   TEXT,
  filas_totales    INTEGER DEFAULT 0,
  filas_importadas INTEGER DEFAULT 0,
  filas_ignoradas  INTEGER DEFAULT 0,  -- rubros, encabezados, vacías
  filas_error      INTEGER DEFAULT 0,
  -- Detalle de errores: [{fila: 5, campo: "precio_unidad", valor: "abc", mensaje: "..."}]
  errores_detalle  JSONB DEFAULT '[]'::jsonb,
  fecha            TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE log_importaciones IS
  'Historial de todas las importaciones realizadas. Útil para auditar y re-procesar errores.';

-- =============================================================
-- ÍNDICES
-- =============================================================

-- articulos_precio: los más críticos para el rendimiento de búsqueda
CREATE INDEX IF NOT EXISTS idx_art_codigo_norm
  ON articulos_precio(codigo_normalizado);

CREATE INDEX IF NOT EXISTS idx_art_lista
  ON articulos_precio(lista_id);

CREATE INDEX IF NOT EXISTS idx_art_rubro
  ON articulos_precio(rubro);

-- Búsqueda full-text en español sobre descripción
CREATE INDEX IF NOT EXISTS idx_art_descripcion_fts
  ON articulos_precio USING GIN (to_tsvector('spanish', descripcion));

-- Búsqueda LIKE rápida por código (para autocompletado)
CREATE INDEX IF NOT EXISTS idx_art_codigo_norm_prefix
  ON articulos_precio(codigo_normalizado text_pattern_ops);

-- listas_precio: filtros frecuentes
CREATE INDEX IF NOT EXISTS idx_lista_estado
  ON listas_precio(estado);

CREATE INDEX IF NOT EXISTS idx_lista_tipo_estado
  ON listas_precio(tipo, estado);

CREATE INDEX IF NOT EXISTS idx_lista_fecha_vigencia
  ON listas_precio(fecha_vigencia DESC);

-- productos_catalogo
CREATE INDEX IF NOT EXISTS idx_cat_codigo_norm
  ON productos_catalogo(codigo_normalizado);

CREATE INDEX IF NOT EXISTS idx_cat_activo
  ON productos_catalogo(activo_catalogo)
  WHERE activo_catalogo = true;

-- log_importaciones
CREATE INDEX IF NOT EXISTS idx_log_lista
  ON log_importaciones(lista_id);

CREATE INDEX IF NOT EXISTS idx_log_fecha
  ON log_importaciones(fecha DESC);

-- =============================================================
-- VISTAS
-- =============================================================

-- Vista principal de consulta: artículos vigentes con flag de precio especial
CREATE OR REPLACE VIEW v_precios_vigentes AS
SELECT
  ap.id,
  ap.codigo_original,
  ap.codigo_normalizado,
  ap.descripcion,
  ap.rubro,
  ap.linea,
  ap.color,
  ap.talle,
  ap.precio_unidad,
  ap.precio_pack,
  ap.precio_pack_cantidad,
  ap.precio_docena,
  ap.precio_sugerido,
  ap.precio_sugerido_num,
  ap.minimo_compra,
  ap.condicion_pago,
  lp.id           AS lista_id,
  lp.nombre       AS lista_nombre,
  lp.tipo         AS lista_tipo,
  lp.proveedor,
  lp.fecha_vigencia,
  lp.iva_incluido,
  lp.factor_iva,
  -- Flag: ¿existe alguna lista especial/oportunidad vigente con este mismo código?
  EXISTS (
    SELECT 1
    FROM   articulos_precio ap2
    JOIN   listas_precio    lp2 ON ap2.lista_id = lp2.id
    WHERE  ap2.codigo_normalizado = ap.codigo_normalizado
      AND  lp2.tipo    IN ('especial', 'oportunidad')
      AND  lp2.estado  = 'vigente'
  ) AS tiene_precio_especial
FROM  articulos_precio ap
JOIN  listas_precio    lp ON ap.lista_id = lp.id
WHERE lp.estado = 'vigente';

COMMENT ON VIEW v_precios_vigentes IS
  'Todos los artículos de listas vigentes, con flag de precio especial disponible.';

-- Vista pública de precios catálogo (sin precio_costo ni porcentaje_markup)
CREATE OR REPLACE VIEW v_precios_catalogo_publico AS
SELECT
  pc.id,
  pc.producto_id,
  pc.lista_precio_id,
  -- precio_costo OMITIDO intencionalmente
  pc.precio_venta_catalogo,
  pc.precio_venta_mayorista,
  pc.precio_sugerido_publico,
  -- porcentaje_markup OMITIDO intencionalmente
  pc.vigente_desde,
  pc.vigente_hasta,
  pc.activo,
  pc.created_at
FROM precios_catalogo pc
WHERE pc.activo = true;

COMMENT ON VIEW v_precios_catalogo_publico IS
  'Precios de catálogo sin precio_costo ni markup. Para roles local_solo_lectura y vendedora_catalogo.';

-- =============================================================
-- FUNCIÓN HELPER: obtener rol del usuario actual
-- SECURITY DEFINER para que RLS pueda llamarla
-- =============================================================

CREATE OR REPLACE FUNCTION get_user_rol()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT rol
  FROM   usuarios_perfil
  WHERE  user_id = auth.uid()
    AND  activo  = true
  LIMIT 1;
$$;

COMMENT ON FUNCTION get_user_rol() IS
  'Devuelve el rol del usuario autenticado. Usada en políticas RLS. SECURITY DEFINER para evitar recursión.';

-- =============================================================
-- FUNCIÓN: crear perfil automáticamente al registrar usuario
-- Se dispara via trigger en auth.users
-- =============================================================

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO usuarios_perfil (user_id, nombre, email, rol)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nombre', split_part(NEW.email, '@', 1)),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'rol', 'local_solo_lectura')
  );
  RETURN NEW;
END;
$$;

-- Trigger sobre auth.users (Supabase lo permite con SECURITY DEFINER)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- =============================================================
-- FUNCIÓN: actualizar updated_at automáticamente
-- =============================================================

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER usuarios_perfil_updated_at
  BEFORE UPDATE ON usuarios_perfil
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER productos_catalogo_updated_at
  BEFORE UPDATE ON productos_catalogo
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
