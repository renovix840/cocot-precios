-- =============================================================
-- MIGRACIÓN 002 — ROW LEVEL SECURITY
-- Ejecutar DESPUÉS de 001_schema_inicial.sql
-- =============================================================

-- =============================================================
-- HABILITAR RLS EN TODAS LAS TABLAS
-- =============================================================

ALTER TABLE usuarios_perfil     ENABLE ROW LEVEL SECURITY;
ALTER TABLE listas_precio       ENABLE ROW LEVEL SECURITY;
ALTER TABLE articulos_precio    ENABLE ROW LEVEL SECURITY;
ALTER TABLE productos_catalogo  ENABLE ROW LEVEL SECURITY;
ALTER TABLE precios_catalogo    ENABLE ROW LEVEL SECURITY;
ALTER TABLE consultas_whatsapp  ENABLE ROW LEVEL SECURITY;
ALTER TABLE log_importaciones   ENABLE ROW LEVEL SECURITY;

-- =============================================================
-- TABLA: usuarios_perfil
-- =============================================================

-- Admin: acceso total a todos los perfiles
CREATE POLICY "admin_all_usuarios_perfil"
  ON usuarios_perfil
  FOR ALL
  USING (get_user_rol() = 'admin')
  WITH CHECK (get_user_rol() = 'admin');

-- Cualquier usuario autenticado: solo puede ver y editar su propio perfil
CREATE POLICY "user_own_perfil_select"
  ON usuarios_perfil
  FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "user_own_perfil_update"
  ON usuarios_perfil
  FOR UPDATE
  USING (user_id = auth.uid())
  -- No puede cambiar su propio rol ni estado activo
  WITH CHECK (
    user_id = auth.uid()
    AND rol    = (SELECT rol    FROM usuarios_perfil WHERE user_id = auth.uid())
    AND activo = (SELECT activo FROM usuarios_perfil WHERE user_id = auth.uid())
  );

-- El trigger handle_new_user() usa SECURITY DEFINER → puede insertar sin esta política
-- Pero la dejamos explícita por claridad
CREATE POLICY "system_insert_perfil"
  ON usuarios_perfil
  FOR INSERT
  WITH CHECK (true);  -- Controlado por el trigger, no por RLS

-- =============================================================
-- TABLA: listas_precio
-- =============================================================

-- Admin: CRUD completo
CREATE POLICY "admin_all_listas_precio"
  ON listas_precio
  FOR ALL
  USING (get_user_rol() = 'admin')
  WITH CHECK (get_user_rol() = 'admin');

-- local_solo_lectura: solo leer listas vigentes (no históricas, no anuladas)
CREATE POLICY "local_select_listas_vigentes"
  ON listas_precio
  FOR SELECT
  USING (
    get_user_rol() = 'local_solo_lectura'
    AND estado = 'vigente'
  );

-- vendedora_catalogo: no accede directamente a listas
-- (accede solo via v_precios_vigentes o v_precios_catalogo_publico)
-- Sin política → sin acceso

-- =============================================================
-- TABLA: articulos_precio
-- =============================================================

-- Admin: CRUD completo
CREATE POLICY "admin_all_articulos_precio"
  ON articulos_precio
  FOR ALL
  USING (get_user_rol() = 'admin')
  WITH CHECK (get_user_rol() = 'admin');

-- local_solo_lectura: artículos de listas vigentes
CREATE POLICY "local_select_articulos_vigentes"
  ON articulos_precio
  FOR SELECT
  USING (
    get_user_rol() = 'local_solo_lectura'
    AND EXISTS (
      SELECT 1
      FROM   listas_precio lp
      WHERE  lp.id     = lista_id
        AND  lp.estado = 'vigente'
    )
  );

-- vendedora_catalogo: solo artículos cuyo código normalizado existe en catálogo activo
CREATE POLICY "vendedora_select_articulos_catalogo"
  ON articulos_precio
  FOR SELECT
  USING (
    get_user_rol() = 'vendedora_catalogo'
    AND EXISTS (
      SELECT 1
      FROM   productos_catalogo pc
      WHERE  pc.codigo_normalizado = articulos_precio.codigo_normalizado
        AND  pc.activo_catalogo    = true
    )
    AND EXISTS (
      SELECT 1
      FROM   listas_precio lp
      WHERE  lp.id     = lista_id
        AND  lp.estado = 'vigente'
    )
  );

-- =============================================================
-- TABLA: productos_catalogo
-- =============================================================

-- Admin: CRUD completo
CREATE POLICY "admin_all_productos_catalogo"
  ON productos_catalogo
  FOR ALL
  USING (get_user_rol() = 'admin')
  WITH CHECK (get_user_rol() = 'admin');

-- local_solo_lectura: puede ver todos los productos del catálogo (activos e inactivos)
-- (útil para comparar qué está en catálogo vs qué hay en las listas)
CREATE POLICY "local_select_productos_catalogo"
  ON productos_catalogo
  FOR SELECT
  USING (get_user_rol() = 'local_solo_lectura');

-- vendedora_catalogo: solo productos activos
CREATE POLICY "vendedora_select_catalogo_activo"
  ON productos_catalogo
  FOR SELECT
  USING (
    get_user_rol() = 'vendedora_catalogo'
    AND activo_catalogo = true
  );

-- =============================================================
-- TABLA: precios_catalogo
-- NOTA: precio_costo y porcentaje_markup son columnas sensibles.
-- La protección de columnas se hace a través de la vista
-- v_precios_catalogo_publico que las omite.
-- Los roles no-admin deben consultar esa vista, no la tabla.
-- =============================================================

-- Admin: CRUD completo sobre la tabla (con precio_costo visible)
CREATE POLICY "admin_all_precios_catalogo"
  ON precios_catalogo
  FOR ALL
  USING (get_user_rol() = 'admin')
  WITH CHECK (get_user_rol() = 'admin');

-- local_solo_lectura y vendedora_catalogo: sin acceso directo a la tabla
-- Deben usar la vista v_precios_catalogo_publico (SECURITY DEFINER)
-- Sin política adicional → tabla bloqueada para ellos

-- =============================================================
-- TABLA: consultas_whatsapp
-- =============================================================

-- Admin: acceso total
CREATE POLICY "admin_all_whatsapp"
  ON consultas_whatsapp
  FOR ALL
  USING (get_user_rol() = 'admin')
  WITH CHECK (get_user_rol() = 'admin');

-- vendedora_catalogo: puede insertar sus propias consultas y ver las suyas
CREATE POLICY "vendedora_insert_whatsapp"
  ON consultas_whatsapp
  FOR INSERT
  WITH CHECK (
    get_user_rol() = 'vendedora_catalogo'
    AND usuario_id = (SELECT id FROM usuarios_perfil WHERE user_id = auth.uid())
  );

CREATE POLICY "vendedora_select_own_whatsapp"
  ON consultas_whatsapp
  FOR SELECT
  USING (
    get_user_rol() = 'vendedora_catalogo'
    AND usuario_id = (SELECT id FROM usuarios_perfil WHERE user_id = auth.uid())
  );

-- =============================================================
-- TABLA: log_importaciones
-- =============================================================

-- Admin: acceso total
CREATE POLICY "admin_all_log_importaciones"
  ON log_importaciones
  FOR ALL
  USING (get_user_rol() = 'admin')
  WITH CHECK (get_user_rol() = 'admin');

-- Resto: sin acceso (logs son internos)

-- =============================================================
-- GRANTS SOBRE VISTAS
-- Las vistas con SECURITY DEFINER bypasean RLS de la tabla subyacente
-- Solo damos SELECT sobre la vista, no sobre la tabla
-- =============================================================

-- Nota: En Supabase, los roles de base de datos son anon y authenticated.
-- El control de acceso por rol de aplicación (admin/local/vendedora)
-- lo maneja RLS a través de get_user_rol().
-- Las vistas públicas se marcan como SECURITY DEFINER para evitar
-- que RLS de la tabla subyacente las bloquee.

-- v_precios_catalogo_publico ya es una VIEW sin SECURITY DEFINER,
-- por lo que hereda RLS de precios_catalogo.
-- Para que local y vendedora puedan acceder, la convertimos en función:

CREATE OR REPLACE FUNCTION get_precios_catalogo_publico()
RETURNS TABLE (
  id                      UUID,
  producto_id             UUID,
  lista_precio_id         UUID,
  precio_venta_catalogo   NUMERIC,
  precio_venta_mayorista  NUMERIC,
  precio_sugerido_publico NUMERIC,
  vigente_desde           DATE,
  vigente_hasta           DATE,
  activo                  BOOLEAN,
  created_at              TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT
    id,
    producto_id,
    lista_precio_id,
    precio_venta_catalogo,
    precio_venta_mayorista,
    precio_sugerido_publico,
    vigente_desde,
    vigente_hasta,
    activo,
    created_at
  FROM precios_catalogo
  WHERE activo = true;
$$;
