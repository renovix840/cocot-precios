// src/hooks/useConsultaRapida.ts
import { useState, useCallback, useEffect, useRef } from 'react';
import { busquedaService, configuracionService } from '../lib/preciosService';
import { calcularPrecios, type ParamsCalculo } from '../lib/calculadoraMayorista';
import type { PrecioVigente, ConfiguracionComercial, PreciosCalculados } from '../types';

// Parámetros por defecto cuando no hay configuración comercial en BD
// (aplica al rol 'consulta' que no puede leer configuracion_comercial)
const PARAMS_DEFAULT: ParamsCalculo = {
  iva_porcentaje:                0.21,
  descuento_costo_porcentaje:    0.15,
  margen_mayorista_porcentaje:   0.30,
  margen_catalogo_porcentaje:    0.4083,
  margen_revendedora_porcentaje: 0.50,
  multiplicador_local_min:       1.50,
  multiplicador_local_max:       1.80,
};

const DEBOUNCE_MS = 350;

const esCodigo = (texto: string): boolean =>
  /^\d+([.,]\d+)?$/.test(texto.trim());

const normalizarCodigo = (texto: string): string =>
  texto.trim().replace(',', '.');

export interface ResultadoConsulta {
  articulo: PrecioVigente;
  precios:  PreciosCalculados;
}

export function useConsultaRapida() {
  const [query,           setQuery]           = useState('');
  const [rubro,           setRubro]           = useState('');
  const [busquedaParcial, setBusquedaParcial] = useState(false);
  const [resultados,      setResultados]      = useState<PrecioVigente[]>([]);
  const [seleccionado,    setSeleccionado]    = useState<ResultadoConsulta | null>(null);
  const [configBD,        setConfigBD]        = useState<ConfiguracionComercial | null>(null);
  const [simParams,       setSimParams]       = useState<ParamsCalculo | null>(null);
  const [cargando,        setCargando]        = useState(false);
  const [error,           setError]           = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cargar configuración activa al montar
  useEffect(() => {
    configuracionService.getActiva().then((c) => {
      const cfg = c as ConfiguracionComercial | null;
      setConfigBD(cfg);
      if (cfg) {
        setSimParams({
          iva_porcentaje:                cfg.iva_porcentaje,
          descuento_costo_porcentaje:    cfg.descuento_costo_porcentaje,
          margen_mayorista_porcentaje:   cfg.margen_mayorista_porcentaje,
          margen_catalogo_porcentaje:    cfg.margen_catalogo_porcentaje,
          margen_revendedora_porcentaje: cfg.margen_revendedora_porcentaje,
          multiplicador_local_min:       cfg.multiplicador_local_min,
          multiplicador_local_max:       cfg.multiplicador_local_max,
        });
      } else {
        // Sin config en BD (ej: rol consulta sin acceso) — usar defaults
        setSimParams(PARAMS_DEFAULT);
      }
    }).catch(() => {
      // Error de red o RLS — usar defaults igualmente
      setSimParams(PARAMS_DEFAULT);
    });
  }, []);

  const resetearSimulacion = useCallback(() => {
    if (!configBD) return;
    setSimParams({
      iva_porcentaje:                configBD.iva_porcentaje,
      descuento_costo_porcentaje:    configBD.descuento_costo_porcentaje,
      margen_mayorista_porcentaje:   configBD.margen_mayorista_porcentaje,
      margen_catalogo_porcentaje:    configBD.margen_catalogo_porcentaje,
      margen_revendedora_porcentaje: configBD.margen_revendedora_porcentaje,
      multiplicador_local_min:       configBD.multiplicador_local_min,
      multiplicador_local_max:       configBD.multiplicador_local_max,
    });
  }, [configBD]);

  // Calcular y seleccionar un artículo
  const calcularYSeleccionar = useCallback(async (
    articulo: PrecioVigente,
    params: ParamsCalculo
  ) => {
    let precioEspecial: number | null = null;
    if (articulo.tiene_precio_especial) {
      try {
        const esp = await busquedaService.getPreciosEspeciales(articulo.codigo_normalizado);
        if (esp.length > 0 && esp[0].precio_unidad) precioEspecial = esp[0].precio_unidad;
      } catch { /* ignorar */ }
    }
    const precios = calcularPrecios(
      articulo.precio_unidad ?? 0,
      params,
      articulo.precio_sugerido,
      precioEspecial,
    );
    setSeleccionado({ articulo, precios });
  }, []);

  // Búsqueda con debounce
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);

    const queryTrim = query.trim();
    if (!queryTrim && !rubro) {
      setResultados([]);
      setSeleccionado(null);
      return;
    }

    timerRef.current = setTimeout(async () => {
      try {
        setCargando(true);
        setError(null);
        setSeleccionado(null);  // limpiar selección en cada nueva búsqueda

        let encontrados: PrecioVigente[] = [];

        if (queryTrim && esCodigo(queryTrim)) {
          const codigoNorm = normalizarCodigo(queryTrim);
          const exactos = await busquedaService.buscarPorCodigoExacto(codigoNorm);

          if (busquedaParcial) {
            const parciales = await busquedaService.buscar({
              query: queryTrim,
              rubro: rubro || undefined,
              limit: 40,
            });
            const idsExactos = new Set(exactos.map((a) => a.id));
            encontrados = [...exactos, ...parciales.filter((a) => !idsExactos.has(a.id))];
          } else {
            encontrados = exactos;
          }
        } else {
          encontrados = await busquedaService.buscar({
            query: queryTrim || undefined,
            rubro: rubro     || undefined,
            limit: 60,
          });
        }

        setResultados(encontrados);

        // Auto-seleccionar si hay exactamente UN resultado
        if (encontrados.length === 1 && simParams) {
          await calcularYSeleccionar(encontrados[0], simParams);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Error al buscar.');
      } finally {
        setCargando(false);
      }
    }, DEBOUNCE_MS);

    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  // calcularYSeleccionar es estable (useCallback sin deps cambiantes)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, rubro, busquedaParcial]);

  // Selección manual desde la tabla
  const seleccionar = useCallback(async (articulo: PrecioVigente | null) => {
    if (!articulo) { setSeleccionado(null); return; }
    const params = simParams ?? PARAMS_DEFAULT;
    await calcularYSeleccionar(articulo, params);
    setError(null);
  }, [simParams, calcularYSeleccionar]);

  // Recalcular en vivo cuando cambia el simulador
  useEffect(() => {
    if (!seleccionado || !simParams) return;
    const { articulo } = seleccionado;
    const precios = calcularPrecios(
      articulo.precio_unidad ?? 0,
      simParams,
      articulo.precio_sugerido,
      seleccionado.precios.precio_especial,
    );
    setSeleccionado({ articulo, precios });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simParams]);

  const limpiar = useCallback(() => {
    setQuery('');
    setRubro('');
    setResultados([]);
    setSeleccionado(null);
  }, []);

  const simModificado = !!(simParams && configBD && (
    simParams.iva_porcentaje               !== configBD.iva_porcentaje ||
    simParams.descuento_costo_porcentaje   !== configBD.descuento_costo_porcentaje ||
    simParams.margen_mayorista_porcentaje  !== configBD.margen_mayorista_porcentaje ||
    simParams.margen_catalogo_porcentaje   !== configBD.margen_catalogo_porcentaje ||
    simParams.margen_revendedora_porcentaje!== configBD.margen_revendedora_porcentaje
  ));

  return {
    query, setQuery,
    rubro, setRubro,
    busquedaParcial, setBusquedaParcial,
    queryEsCodigo: esCodigo(query),
    resultados,
    seleccionado,
    configBD,
    simParams, setSimParams,
    simModificado,
    resetearSimulacion,
    cargando,
    error,
    seleccionar,
    limpiar,
  };
}