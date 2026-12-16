/**
 * Modelos TS del catálogo GET /api/catalogos/: zonas anatómicas,
 * patrones de ventilación disponibles y rango de grosor permitido.
 * El frontend los usa para llenar los <p-select> sin hardcodear valores.
 */
import { Zona } from '../escaneo/escaneo.model';

export interface ZonaOpcion {
  valor: Zona;
  etiqueta: string;
}

export interface Patron {
  clave: string;
  nombre: string;
  descripcion: string;
  tamano: number;
  espaciado: number;
}

export interface RangoGrosor {
  min: number;
  max: number;
  defecto: number;
}

export interface Catalogo {
  zonas: ZonaOpcion[];
  patrones: Patron[];
  grosor: RangoGrosor;
}
