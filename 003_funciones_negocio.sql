-- =============================================================
-- MIGRACIÓN 003 — FUNCIONES DE NEGOCIO
-- Lógica del comparativo y gestión de vigencia
-- =============================================================

-- =============================================================
-- FUNCIÓN: comparar_listas
-- Devuelve el comparativo entre dos listas seleccionadas
-- =============================================================

CREATE OR REPLACE FUNCTION comparar_listas(
  p_lista_anterior_id UUID,
  p_lista_actual_id   UUID
)
RETURNS TABLE (
  codigo_normalizado      TEXT,
  codigo_original_ant     TEXT,
  codigo_original_act     TEXT,
  descripcion_anterior    TEXT,
  descripcion_actual      TEXT,
  descripcion_cambio      BOOLEAN,
  rubro                   TEXT,
  linea                   TEXT,
  color                   TEXT,
  talle                   TEXT,
  precio_unidad_anterior  NUMERIC,
  precio_unidad_actual    NUMERIC,
  diferencia_pesos        NUMERIC,
  porcentaje_aumento      NUMERIC,
  precio_docena_anterior  NUMERIC,
  precio_docena_actual    NUMERIC,
  precio_sugerido_ant     TEXT,
  precio_sugerido_act     TEXT,
  es_nuevo                BOOLEAN,   -- solo en lista actual
  fue_eliminado           BOOLEAN    -- solo en lista anterior
)
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  WITH
  anterior AS (
    SELECT
      codigo_normalizado,
      codigo_original,
      descripcion,
      rubro,
      linea,
      color,
      talle,
      precio_unidad,
      precio_docena,
      precio_sugerido
    FROM articulos_precio
    WHERE lista_id = p_lista_anterior_id
  ),
  actual AS (
    SELECT
      codigo_normalizado,
      codigo_original,
      descripcion,
      rubro,
      linea,
      color,
      talle,
      precio_unidad,
      precio_docena,
      precio_sugerido
    FROM articulos_precio
    WHERE lista_id = p_lista_actual_id
  )
  SELECT
    COALESCE(act.codigo_normalizado, ant.codigo_normalizado)   AS codigo_normalizado,
    ant.codigo_original                                         AS codigo_original_ant,
    act.codigo_original                                         AS codigo_original_act,
    ant.descripcion                                             AS descripcion_anterior,
    act.descripcion                                             AS descripcion_actual,
    (ant.descripcion IS DISTINCT FROM act.descripcion
     AND ant.descripcion IS NOT NULL
     AND act.descripcion IS NOT NULL)                           AS descripcion_cambio,
    COALESCE(act.rubro, ant.rubro)                              AS rubro,
    COALESCE(act.linea, ant.linea)                              AS linea,
    COALESCE(act.color, ant.color)                              AS color,
    COALESCE(act.talle, ant.talle)                              AS talle,
    ant.precio_unidad                                           AS precio_unidad_anterior,
    act.precio_unidad                                           AS precio_unidad_actual,
    CASE
      WHEN ant.precio_unidad IS NOT NULL AND act.precio_unidad IS NOT NULL
      THEN ROUND(act.precio_unidad - ant.precio_unidad, 2)
      ELSE NULL
    END                                                         AS diferencia_pesos,
    CASE
      WHEN ant.precio_unidad IS NOT NULL
        AND act.precio_unidad IS NOT NULL
        AND ant.precio_unidad <> 0
      THEN ROUND(
             ((act.precio_unidad - ant.precio_unidad) / ant.precio_unidad) * 100,
             2
           )
      ELSE NULL
    END                                                         AS porcentaje_aumento,
    ant.precio_docena                                           AS precio_docena_anterior,
    act.precio_docena                                           AS precio_docena_actual,
    ant.precio_sugerido                                         AS precio_sugerido_ant,
    act.precio_sugerido                                         AS precio_sugerido_act,
    (ant.codigo_normalizado IS NULL)                            AS es_nuevo,
    (act.codigo_normalizado IS NULL)                            AS fue_eliminado
  FROM actual act
  FULL OUTER JOIN anterior ant USING (codigo_normalizado)
  ORDER BY
    COALESCE(act.rubro, ant.rubro) NULLS LAST,
    COALESCE(act.codigo_normalizado, ant.codigo_normalizado)
$$;

COMMENT ON FUNCTION comparar_listas IS
  'Compara dos listas por código_normalizado. Devuelve artículos nuevos, eliminados y cambios de precio.';

-- =============================================================
-- FUNCIÓN: marcar_historica_lista_anterior
-- Al confirmar una nueva lista normal, las anteriores del mismo
-- tipo y proveedor pasan a estado 'historica'.
-- Las listas especiales/oportunidad NO se tocan.
-- =============================================================

CREATE OR REPLACE FUNCTION marcar_historica_lista_anterior(
  p_nueva_lista_id UUID
)
RETURNS INTEGER  -- cantidad de listas marcadas como históricas
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_proveedor   TEXT;
  v_tipo        TEXT;
  v_fecha_carga TIMESTAMPTZ;
  v_cantidad    INTEGER;
BEGIN
  -- Obtener datos de la nueva lista
  SELECT proveedor, tipo, fecha_carga
  INTO   v_proveedor, v_tipo, v_fecha_carga
  FROM   listas_precio
  WHERE  id = p_nueva_lista_id;

  -- Solo aplica a listas tipo 'normal'
  -- Las especiales/oportunidad/mayorista no afectan a otras listas
  IF v_tipo <> 'normal' THEN
    RETURN 0;
  END IF;

  -- Marcar como históricas las listas normales anteriores del mismo proveedor
  UPDATE listas_precio
  SET    estado = 'historica'
  WHERE  proveedor    = v_proveedor
    AND  tipo         = 'normal'
    AND  estado       = 'vigente'
    AND  id          <> p_nueva_lista_id
    AND  fecha_carga  < v_fecha_carga;

  GET DIAGNOSTICS v_cantidad = ROW_COUNT;
  RETURN v_cantidad;
END;
$$;

COMMENT ON FUNCTION marcar_historica_lista_anterior IS
  'Al importar una lista normal nueva, pasa las anteriores del mismo proveedor a estado historica. Solo actúa sobre tipo=normal.';

-- =============================================================
-- FUNCIÓN: buscar_precios
-- Búsqueda full-text + por código + por rubro
-- Devuelve artículos vigentes con precios especiales vinculados
-- =============================================================

CREATE OR REPLACE FUNCTION buscar_precios(
  p_query     TEXT    DEFAULT NULL,  -- código parcial o descripción
  p_rubro     TEXT    DEFAULT NULL,
  p_linea     TEXT    DEFAULT NULL,
  p_tipo_list TEXT[]  DEFAULT ARRAY['normal', 'especial', 'oportunidad', 'mayorista'],
  p_limit     INTEGER DEFAULT 50,
  p_offset    INTEGER DEFAULT 0
)
RETURNS TABLE (
  id                    UUID,
  codigo_original       TEXT,
  codigo_normalizado    TEXT,
  descripcion           TEXT,
  rubro                 TEXT,
  linea                 TEXT,
  color                 TEXT,
  talle                 TEXT,
  precio_unidad         NUMERIC,
  precio_pack           NUMERIC,
  precio_pack_cantidad  SMALLINT,
  precio_docena         NUMERIC,
  precio_sugerido       TEXT,
  precio_sugerido_num   NUMERIC,
  minimo_compra         TEXT,
  condicion_pago        TEXT,
  lista_id              UUID,
  lista_nombre          TEXT,
  lista_tipo            TEXT,
  proveedor             TEXT,
  fecha_vigencia        DATE,
  tiene_precio_especial BOOLEAN
)
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT
    v.id,
    v.codigo_original,
    v.codigo_normalizado,
    v.descripcion,
    v.rubro,
    v.linea,
    v.color,
    v.talle,
    v.precio_unidad,
    v.precio_pack,
    v.precio_pack_cantidad,
    v.precio_docena,
    v.precio_sugerido,
    v.precio_sugerido_num,
    v.minimo_compra,
    v.condicion_pago,
    v.lista_id,
    v.lista_nombre,
    v.lista_tipo,
    v.proveedor,
    v.fecha_vigencia,
    v.tiene_precio_especial
  FROM v_precios_vigentes v
  WHERE
    -- Filtro por tipo de lista
    v.lista_tipo = ANY(p_tipo_list)
    -- Filtro por rubro (exacto, case-insensitive)
    AND (p_rubro IS NULL OR LOWER(v.rubro) = LOWER(p_rubro))
    -- Filtro por línea
    AND (p_linea IS NULL OR LOWER(v.linea) = LOWER(p_linea))
    -- Filtro por código O descripción (full-text o LIKE)
    AND (
      p_query IS NULL
      OR v.codigo_normalizado ILIKE '%' || p_query || '%'
      OR v.codigo_original    ILIKE '%' || p_query || '%'
      OR to_tsvector('spanish', v.descripcion) @@ plainto_tsquery('spanish', p_query)
      OR v.descripcion ILIKE '%' || p_query || '%'
    )
  ORDER BY
    -- Priorizar matches exactos de código
    CASE WHEN v.codigo_normalizado = p_query THEN 0 ELSE 1 END,
    v.rubro   NULLS LAST,
    v.lista_tipo,
    v.codigo_normalizado
  LIMIT  p_limit
  OFFSET p_offset
$$;

-- =============================================================
-- FUNCIÓN: get_precios_especiales_de_codigo
-- Devuelve todos los precios especiales vigentes para un código
-- =============================================================

CREATE OR REPLACE FUNCTION get_precios_especiales_de_codigo(
  p_codigo_normalizado TEXT
)
RETURNS TABLE (
  codigo_original   TEXT,
  descripcion       TEXT,
  precio_unidad     NUMERIC,
  precio_pack       NUMERIC,
  precio_docena     NUMERIC,
  minimo_compra     TEXT,
  condicion_pago    TEXT,
  lista_nombre      TEXT,
  fecha_vigencia    DATE,
  observaciones     TEXT
)
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT
    ap.codigo_original,
    ap.descripcion,
    ap.precio_unidad,
    ap.precio_pack,
    ap.precio_docena,
    ap.minimo_compra,
    ap.condicion_pago,
    lp.nombre     AS lista_nombre,
    lp.fecha_vigencia,
    ap.observaciones
  FROM  articulos_precio ap
  JOIN  listas_precio    lp ON ap.lista_id = lp.id
  WHERE ap.codigo_normalizado = p_codigo_normalizado
    AND lp.tipo   IN ('especial', 'oportunidad')
    AND lp.estado  = 'vigente'
  ORDER BY lp.fecha_vigencia DESC
$$;

-- =============================================================
-- FUNCIÓN: get_rubros_vigentes
-- Lista de rubros únicos para filtros de UI
-- =============================================================

CREATE OR REPLACE FUNCTION get_rubros_vigentes()
RETURNS TABLE (rubro TEXT, cantidad BIGINT)
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT
    rubro,
    COUNT(*) AS cantidad
  FROM  v_precios_vigentes
  WHERE rubro IS NOT NULL
    AND lista_tipo = 'normal'
  GROUP BY rubro
  ORDER BY rubro
$$;
