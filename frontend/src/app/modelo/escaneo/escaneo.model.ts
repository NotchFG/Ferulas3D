/**
 * Modelos TS del dominio 3D (Escaneo).
 * `Escaneo` replica el JSON de EscaneoSerializer; las interfaces `Reporte*`
 * tipan el contenido del campo `reporte` (JSON) que llena cada etapa del
 * pipeline; `Resultado*` son los cuerpos que se envían a cada endpoint.
 */

export type Zona =
  | 'antebrazo'
  | 'muneca'
  | 'brazo'
  | 'mano'
  | 'pierna'
  | 'tobillo';

export type Etapa = 'subido' | 'procesado' | 'con_grosor' | 'ventilado';

export type Version = 'original' | 'limpio' | 'volumen' | 'ventilado';

export type FormatoDescarga = 'stl' | '3mf';

export interface CheckValidacion {
  nombre: string;
  estado: 'ok' | 'warn' | 'fail';
  detalle: string;
}

export interface ReporteProcesado {
  vertices_inicio?: number;
  vertices_final?: number;
  caras_inicio?: number;
  caras_final?: number;
  partes_descartadas?: number;
  watertight?: boolean;
}

export interface ReporteVolumen {
  grosor_mm?: number;
  aristas_borde?: number;
  watertight_volumen?: boolean;
  volumen_cm3?: number | null;
  tamano_mm?: number[];
  revisar_unidades?: boolean;
}

export interface ReporteVentilacion {
  patron?: string;
  tamano_mm?: number;
  espaciado_mm?: number;
  orificios?: number;
  filas?: number;
  columnas?: number;
  volumen_final_cm3?: number;
  reduccion_pct?: number;
  watertight_final?: boolean;
}

export interface ReporteValidacion {
  aprobado: boolean;
  checks: CheckValidacion[];
  dimensiones_mm: number[];
  triangulos: number;
}

export interface Reporte
  extends ReporteProcesado {
  volumen?: ReporteVolumen;
  ventilacion?: ReporteVentilacion;
  validacion?: ReporteValidacion;
}

export interface Escaneo {
  id: number;
  paciente: number;
  paciente_nombre: string;
  zona: Zona;
  zona_display: string;
  formato: string;
  archivo_nombre: string | null;
  reporte: Reporte;
  creado: string;
  etapa: Etapa;
  tiene_limpio: boolean;
  tiene_volumen: boolean;
  tiene_ventilado: boolean;
}

export interface ResultadoProcesar {
  inicio_corte: number;
  fin_corte: number;
}

export interface ResultadoVolumen {
  grosor: number;
}

export interface ResultadoVentilacion {
  patron: string;
  tamano?: number | null;
  espaciado?: number | null;
}

export interface RespuestaPaginada<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
