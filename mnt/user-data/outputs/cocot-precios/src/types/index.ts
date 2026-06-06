// =============================================================
// TIPOS BASE — Sincronizados con el schema PostgreSQL
// src/types/index.ts
// =============================================================

// =============================================================
// ENUMS — Deben coincidir exactamente con los CHECK de Postgres
// =============================================================

export type UserRol =
  | 'admin'
  | 'local_solo_lectura'
  | 'vendedora_catalogo';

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

// =============================================================
// ENTIDADES DE BASE DE DATOS
// Nombres de campos = nombres de columnas en Postgres (snake_case)
// =============================================================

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
  fecha_vigencia: string;          // ISO date: "2025-10-06"
  fecha_carga: string;             // ISO datetime
  archivo_origen: string | null;
  estado: ListaEstado;
  observaciones: string | null;
  cargado_por: string | null;      // UUID ref a usuarios_perfil.id
  condicion_pago: string | null;
  minimo_compra: string | null;
  iva_incluido: boolean;
  factor_iva: number;              // default 1.21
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
  precio_sugerido: string | null;       // texto, puede ser "2x3950"
  precio_sugerido_num: number | null;   // valor numérico si es parseable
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
  precio_costo: number | null;           // solo admin — omitido en v_precios_catalogo_publico
  precio_venta_catalogo: number | null;
  precio_venta_mayorista: number | null;
  precio_sugerido_publico: number | null;
  porcentaje_markup: number | null;      // solo admin
  vigente_desde: string;
  vigente_hasta: string | null;
  activo: boolean;
  created_at: string;
}

// Versión pública de PrecioCatalogo (sin campos sensibles)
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

// =============================================================
// TIPOS DE RESULTADO DE VISTAS Y FUNCIONES
// =============================================================

// Resultado de v_precios_vigentes + join con datos de lista
export interface PrecioVigente extends ArticuloPrecio {
  lista_nombre: string;
  lista_tipo: ListaTipo;
  proveedor: string;
  fecha_vigencia: string;
  iva_incluido: boolean;
  factor_iva: number;
  tiene_precio_especial: boolean;
}

// Resultado extendido para la vista de detalle de un artículo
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

// =============================================================
// TIPOS DEL COMPARATIVO
// =============================================================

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

// =============================================================
// TIPOS DE LA LISTA MAYORISTA
// =============================================================

export interface ConfigMargenes {
  porcentaje_iva: number;          // default 0.21
  descuento_costo: number;         // default 0.15 (costo neto = lista_c_iva - 15%)
  markup_mayorista: number;        // default 0.30
  markup_catalogo: number;         // default 0.4083 (calculado del Excel)
  markup_sugerido: number;         // default 0.75 aprox.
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
