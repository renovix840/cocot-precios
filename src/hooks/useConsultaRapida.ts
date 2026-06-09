// src/hooks/useConsultaRapida.ts
import { useState, useCallback, useEffect, useRef } from 'react';
import { busquedaService, configuracionService } from '../lib/preciosService';
import { calcularPrecios, type ParamsCalculo } from '../lib/calculadoraMayorista';
import type { PrecioVigente, ConfiguracionComercial, PreciosCalculados } from '../types';

// Parámetros por defecto cuando no hay configuración comercial en BD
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

// Merge vigentes + históricos:
// - Vigentes siempre primero
// - Si código ya está en vigentes, los históricos del mismo código van DESPUÉS (no se eliminan)
// - Se eliminan duplicados exactos (mismo id)
function mergearResultados(
  vigentes: PrecioVigente[],
  historicos: PrecioVigente[]
): PrecioVigente[] {
  const idsYa = new Set(vigentes.map(v => v.id));
  // De los históricos, excluir los que ya están como vigentes (mismo id)
  const historicosNuevos = historicos.filter(h => !idsYa.has(h.id));
  // Marcar explícitamente los vigentes como no históricos
  const vigentesM = vigentes.map(v => ({ ...v, es_historico: false }));
  return [...vigentesM, ...historicosNuevos];
}

export function useConsultaRapida() {
  const [query,             setQuery]             = useState('');
  const [rubro,             setRubro]             = useState('');
  const [busquedaParcial,   setBusquedaParcial]   = useState(false);
  const [incluirNoVigentes, setIncluirNoVigentes] = useState(false);
  const [resultados,        setResultados]        = useState<PrecioVigente[]>([]);
  const [sinResultadoVigente, setSinResultadoVigente] = useState(false); // código existe solo en historial
  const [seleccionado,      setSeleccionado]      = useState<ResultadoConsulta | null>(null);
  const [configBD,          setConfigBD]          = useState<ConfiguracionComercial | null>(null);
  const [simParams,         setSimParams]         = useState<ParamsCalculo | null>(null);
  const [cargando,          setCargando]          = useState(false);
  const [error,             setError]             = useState<string | null>(null);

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
        setSimParams(PARAMS_DEFAULT);
      }
    }).catch(() => { setSimParams(PARAMS_DEFAULT); });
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

  // Búsqueda con debounce — se re-ejecuta cuando cambia query, rubro, busquedaParcial o incluirNoVigentes
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);

    const queryTrim = query.trim();
    if (!queryTrim && !rubro) {
      setResultados([]);
      setSeleccionado(null);
      setSinResultadoVigente(false);
      return;
    }

    timerRef.current = setTimeout(async () => {
      try {
        setCargando(true);
        setError(null);
        setSeleccionado(null);
        setSinResultadoVigente(false);

        const params = simParams ?? PARAMS_DEFAULT;
        let encontrados: PrecioVigente[] = [];

        if (queryTrim && esCodigo(queryTrim)) {
          // ── BÚSQUEDA POR CÓDIGO ──────────────────────────────────
          const codigoNorm = normalizarCodigo(queryTrim);

          // Siempre buscar vigentes primero
          let vigentes = await busquedaService.buscarPorCodigoExacto(codigoNorm);

          if (busquedaParcial) {
            const parciales = await busquedaService.buscar({
              query: queryTrim, rubro: rubro || undefined, limit: 40,
            });
            const idsExactos = new Set(vigentes.map(a => a.id));
            vigentes = [...vigentes, ...parciales.filter(a => !idsExactos.has(a.id))];
          }

          if (incluirNoVigentes) {
            // Traer también históricos del mismo código
            const historicos = await busquedaService.buscarCodigoEnHistorico(codigoNorm);
            encontrados = mergearResultados(vigentes, historicos);
          } else {
            encontrados = vigentes;
          }

          // Si no hay vigentes pero existe en historial: señalizar
          const hayVigentes = encontrados.some(r => !r.es_historico);
          if (!hayVigentes && encontrados.length === 0) {
            // Chequear silenciosamente si existe en historial para mostrar el aviso
            const existeEnHistorial = await busquedaService.buscarCodigoEnHistorico(codigoNorm);
            if (existeEnHistorial.length > 0) {
              setSinResultadoVigente(true);
              // Si incluirNoVigentes está off: NO mostrar resultados, solo el aviso
              if (!incluirNoVigentes) {
                setResultados([]);
                setCargando(false);
                return;
              }
              encontrados = existeEnHistorial;
            }
          }

        } else {
          // ── BÚSQUEDA POR DESCRIPCIÓN/RUBRO ──────────────────────
          if (incluirNoVigentes) {
            const todos = await busquedaService.buscarEnHistorico({
              query: queryTrim || undefined,
              rubro: rubro     || undefined,
              limit: 80,
            });
            // Separar vigentes de históricos y mergear (vigentes primero)
            const vigentes   = todos.filter(r => !r.es_historico);
            const historicos = todos.filter(r =>  r.es_historico);
            encontrados = mergearResultados(vigentes, historicos);
          } else {
            encontrados = await busquedaService.buscar({
              query: queryTrim || undefined,
              rubro: rubro     || undefined,
              limit: 60,
            });
          }
        }

        setResultados(encontrados);

        // Auto-seleccionar: exacto vigente primero, o primero disponible
        if (encontrados.length === 1) {
          await calcularYSeleccionar(encontrados[0], params);
        } else if (encontrados.length > 1 && queryTrim && esCodigo(queryTrim)) {
          const codigoNorm = normalizarCodigo(queryTrim);
          // Preferir el vigente exacto; si no hay, el primero que sea exacto
          const exactoVigente = encontrados.find(
            a => a.codigo_normalizado === codigoNorm && !a.es_historico
          );
          const exactoCualquiera = encontrados.find(
            a => a.codigo_normalizado === codigoNorm
          );
          const autoSelect = exactoVigente ?? exactoCualquiera;
          if (autoSelect) await calcularYSeleccionar(autoSelect, params);
        }

      } catch (e) {
        setError(e instanceof Error ? e.message : 'Error al buscar.');
      } finally {
        setCargando(false);
      }
    }, DEBOUNCE_MS);

    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, rubro, busquedaParcial, incluirNoVigentes]);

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
    setSinResultadoVigente(false);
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
    incluirNoVigentes, setIncluirNoVigentes,
    sinResultadoVigente,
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
