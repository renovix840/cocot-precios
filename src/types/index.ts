// =============================================================
// src/types/index.ts
// Tipos base sincronizados con el schema PostgreSQL.
// Solo TypeScript puro — sin imports, sin Deno, sin Node.
// =============================================================

// ------------------------------------------------------------------
// ENUMS (deben coincidir exactamente con los CHECK de Postgres)
// ------------------------------------------------------------------

// ROLES: solo admin y consulta para producción inicial
export type UserRol =
  | 'admin'
  | 'consulta';

export type ListaTipo =
  | 'normal'
  | 'especial'
  | 'mayorista'
  | 'oportunidad';

export type ListaEstado =
  | 'vigente'
  | 'historica'
  | 'anulada';

export type OrigenImagen =
  | 'manual'
  | 'cocot'
  | 'otro';

export type EstadoConsulta =
  | 'enviada'
  | 'respondida'
  | 'cancelada';

// ------------------------------------------------------------------
// ENTIDADES DE BASE DE DATOS
// ------------------------------------------------------------------

export interface UsuarioPerfil {
  id: string;
  user_id: string;
  nombre: string;
  email: string;
  telefono: string | null;
  rol: UserRol;
  activo: boolean;
  created_at: string;
  updated_at: string;
}

export interface ListaPrecio {
  id: string;
  proveedor: string;
  nombre: string;
  tipo: ListaTipo;
  fecha_vigencia: string;
  fecha_carga: string;
  archivo_origen: string | null;
  estado: ListaEstado;
  observaciones: string | null;
  cargado_por: string | null;
  condicion_pago: string | null;
  minimo_compra: string | null;
  iva_incluido: boolean;
  factor_iva: number;
  mes_vigencia: number | null;
  anio_vigencia: number | null;
  version_mes: number;
  es_vigente: boolean;
  created_at: string;
}

export interface ArticuloPrecio {
  id: string;
  lista_id: string;
  codigo_original: string;
  codigo_normalizado: string;
  descripcion: string;
  rubro: string | null;
  linea: string | null;
  color: string | null;
  talle: string | null;
  precio_unidad: number | null;
  precio_pack: number | null;
  precio_pack_cantidad: number | null;
  precio_docena: number | null;
  precio_sugerido: string | null;
  precio_sugerido_num: number | null;
  minimo_compra: string | null;
  condicion_pago: string | null;
  observaciones: string | null;
  origen_hoja: string | null;
  fila_origen: number | null;
  created_at: string;
}

export interface ProductoCatalogo {
  id: string;
  codigo_normalizado: string;
  codigo_original: string;
  nombre_publico: string;
  descripcion_publica: string | null;
  rubro: string | null;
  linea: string | null;
  color: string | null;
  talle: string | null;
  imagen_principal: string | null;
  imagenes_extra: string[];
  origen_imagen: OrigenImagen | null;
  url_origen: string | null;
  activo_catalogo: boolean;
  destacado: boolean;
  created_at: string;
  updated_at: string;
}

export interface PrecioCatalogo {
  id: string;
  producto_id: string;
  lista_precio_id: string | null;
  precio_costo: number | null;
  precio_venta_catalogo: number | null;
  precio_venta_mayorista: number | null;
  precio_sugerido_publico: number | null;
  porcentaje_markup: number | null;
  vigente_desde: string;
  vigente_hasta: string | null;
  activo: boolean;
  created_at: string;
}

export type PrecioCatalogoPublico = Omit<
  PrecioCatalogo,
  'precio_costo' | 'porcentaje_markup'
>;

export interface ConsultaWhatsapp {
  id: string;
  producto_id: string | null;
  usuario_id: string | null;
  codigo_producto: string | null;
  telefono_destino: string | null;
  mensaje: string | null;
  fecha_consulta: string;
  estado: EstadoConsulta;
}

export interface LogImportacion {
  id: string;
  lista_id: string | null;
  usuario_id: string | null;
  archivo_nombre: string | null;
  filas_totales: number;
  filas_importadas: number;
  filas_ignoradas: number;
  filas_error: number;
  errores_detalle: ErrorImportacionDetalle[];
  fecha: string;
}

export interface ErrorImportacionDetalle {
  fila: number;
  campo: string;
  valor: string;
  mensaje: string;
}

// ------------------------------------------------------------------
// TIPOS DE VISTAS Y FUNCIONES
// ------------------------------------------------------------------

export interface PrecioVigente extends ArticuloPrecio {
  lista_nombre: string;
  lista_tipo: ListaTipo;
  proveedor: string;
  fecha_vigencia: string;
  iva_incluido: boolean;
  factor_iva: number;
  tiene_precio_especial: boolean;
  // Campos opcionales para búsqueda histórica
  lista_estado?: string;       // 'vigente' | 'historica' | 'anulada'
  es_historico?: boolean;      // true si viene de lista historica
}

export interface ArticuloDetalle extends PrecioVigente {
  precios_especiales: PrecioEspecialVinculado[];
}

export interface PrecioEspecialVinculado {
  codigo_original: string;
  descripcion: string;
  precio_unidad: number | null;
  precio_pack: number | null;
  precio_docena: number | null;
  minimo_compra: string | null;
  condicion_pago: string | null;
  lista_nombre: string;
  fecha_vigencia: string;
  observaciones: string | null;
}

// ------------------------------------------------------------------
// COMPARATIVO
// ------------------------------------------------------------------

export interface FilaComparativo {
  codigo_normalizado: string;
  codigo_original_ant: string | null;
  codigo_original_act: string | null;
  descripcion_anterior: string | null;
  descripcion_actual: string | null;
  descripcion_cambio: boolean;
  rubro: string | null;
  linea: string | null;
  color: string | null;
  talle: string | null;
  precio_unidad_anterior: number | null;
  precio_unidad_actual: number | null;
  diferencia_pesos: number | null;
  porcentaje_aumento: number | null;
  precio_docena_anterior: number | null;
  precio_docena_actual: number | null;
  precio_sugerido_ant: string | null;
  precio_sugerido_act: string | null;
  es_nuevo: boolean;
  fue_eliminado: boolean;
}

export interface ResultadoComparativo {
  lista_anterior: Pick<ListaPrecio, 'id' | 'nombre' | 'fecha_vigencia' | 'tipo'>;
  lista_actual: Pick<ListaPrecio, 'id' | 'nombre' | 'fecha_vigencia' | 'tipo'>;
  filas: FilaComparativo[];
  resumen: {
    total: number;
    nuevos: number;
    eliminados: number;
    con_aumento: number;
    con_baja: number;
    sin_cambio: number;
    porcentaje_promedio: number | null;
  };
}

// ------------------------------------------------------------------
// LISTA MAYORISTA
// ------------------------------------------------------------------

export interface ConfigMargenes {
  porcentaje_iva: number;
  descuento_costo: number;
  markup_mayorista: number;
  markup_catalogo: number;
  markup_sugerido: number;
}

export const CONFIG_MARGENES_DEFAULT: ConfigMargenes = {
  porcentaje_iva: 0.21,
  descuento_costo: 0.15,
  markup_mayorista: 0.30,
  markup_catalogo: 0.4083,
  markup_sugerido: 0.75,
};

export interface FilaMayorista {
  codigo: string;
  descripcion: string;
  talles: string | null;
  color: string | null;
  precio_lista_sin_iva: number;
  precio_lista_con_iva: number;
  costo_neto: number;
  precio_mayorista: number;
  precio_catalogo: number;
  precio_sugerido: number;
  lista_origen: string;
  rubro: string | null;
}

// ------------------------------------------------------------------
// CONFIGURACIÓN COMERCIAL
// ------------------------------------------------------------------

export interface ConfiguracionComercial {
  id: string;
  nombre: string;
  tipo: 'mayorista' | 'revendedora' | 'catalogo' | 'especial';
  iva_porcentaje: number;
  descuento_costo_porcentaje: number;
  margen_mayorista_porcentaje: number;
  margen_catalogo_porcentaje: number;
  margen_revendedora_porcentaje: number;
  multiplicador_local_min: number;
  multiplicador_local_max: number;
  activo: boolean;
  created_at: string;
  updated_at: string;
}

export interface PreciosCalculados {
  precio_lista_sin_iva: number;
  precio_lista_con_iva: number;
  costo_neto: number;
  precio_mayorista: number;
  precio_catalogo: number;
  precio_revendedora: number;
  precio_local_min: number;
  precio_local_max: number;
  precio_local_1_5:  number;
  precio_local_1_6:  number;
  precio_local_1_75: number;
  precio_local_1_8:  number;
  promo_2x1: number;
  promo_3x1: number;
  precio_sugerido: number | null;
  precio_especial: number | null;
  utilidad_mayorista_neto: number;
  utilidad_mayorista_neto_pct: number;
  utilidad_catalogo_neto: number;
  utilidad_catalogo_neto_pct: number;
  utilidad_revendedora_neto: number;
  utilidad_revendedora_neto_pct: number;
  utilidad_mayorista_iva: number;
  utilidad_mayorista_iva_pct: number;
  utilidad_catalogo_iva: number;
  utilidad_catalogo_iva_pct: number;
  utilidad_revendedora_iva: number;
  utilidad_revendedora_iva_pct: number;
  dif_mayorista_sugerido: number | null;
  dif_catalogo_sugerido: number | null;
  dif_revendedora_sugerido: number | null;
  util_local_1_5_neto:     number;
  util_local_1_5_neto_pct: number;
  util_local_1_6_neto:     number;
  util_local_1_6_neto_pct: number;
  util_local_1_75_neto:    number;
  util_local_1_75_neto_pct:number;
  util_local_1_8_neto:     number;
  util_local_1_8_neto_pct: number;
  util_local_1_5_iva:      number;
  util_local_1_5_iva_pct:  number;
  util_local_1_6_iva:      number;
  util_local_1_6_iva_pct:  number;
  util_local_1_75_iva:     number;
  util_local_1_75_iva_pct: number;
  util_local_1_8_iva:      number;
  util_local_1_8_iva_pct:  number;
}

// ------------------------------------------------------------------
// PENDIENTES DE CORRECCIÓN
// ------------------------------------------------------------------

export type EstadoPendiente = 'pendiente' | 'corregido' | 'descartado';

export interface ArticuloPendiente {
  id: string;
  lista_id: string | null;
  archivo_origen: string | null;
  fila_original: number | null;
  datos_originales_json: Record<string, unknown>;
  codigo_detectado: string | null;
  descripcion_detectada: string | null;
  precio_detectado: string | null;
  color_detectado: string | null;
  talle_detectado: string | null;
  rubro_detectado: string | null;
  motivo_error: string;
  codigo_corregido: string | null;
  descripcion_corregida: string | null;
  precio_corregido: number | null;
  color_corregido: string | null;
  talle_corregido: string | null;
  rubro_corregido: string | null;
  estado: EstadoPendiente;
  corregido_por: string | null;
  corregido_at: string | null;
  created_at: string;
  updated_at: string;
  lista_nombre?: string;
}
