/**
 * Servicio HTTP de escaneos → pipeline 3D completo.
 *
 *   listarPorPaciente / crear   → /api/pacientes/{id}/escaneos/
 *   procesar / generarVolumen / aplicarVentilacion / validar → etapas
 *   obtenerModelo              → binario del modelo (visor 3D)
 *   descargar                  → STL/3MF validado para imprimir
 *   historial                  → /api/historial/ (férulas terminadas)
 */
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  Escaneo,
  FormatoDescarga,
  ReporteValidacion,
  RespuestaPaginada,
  ResultadoProcesar,
  ResultadoVentilacion,
  ResultadoVolumen,
  Version,
  Zona,
} from '../modelo/escaneo/escaneo.model';
import { environment } from '../../environments/environment';

export interface DescargaModelo {
  datos: ArrayBuffer;
  formato: string;
}

export interface ArchivoDescargado {
  blob: Blob;
  nombre: string;
}

@Injectable({ providedIn: 'root' })
export class EscaneoService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  listarPorPaciente(pacienteId: number): Observable<Escaneo[]> {
    const params = new HttpParams().set('page_size', '200');
    return this.http
      .get<RespuestaPaginada<Escaneo>>(
        `${this.apiUrl}/pacientes/${pacienteId}/escaneos/`,
        { params },
      )
      .pipe(map((respuesta) => respuesta.results));
  }

  obtener(id: number): Observable<Escaneo> {
    return this.http.get<Escaneo>(`${this.apiUrl}/escaneos/${id}/`);
  }

  crear(pacienteId: number, zona: Zona, archivo: File): Observable<Escaneo> {
    const datos = new FormData();
    datos.append('zona', zona);
    datos.append('archivo', archivo);
    return this.http.post<Escaneo>(
      `${this.apiUrl}/pacientes/${pacienteId}/escaneos/`,
      datos,
    );
  }

  procesar(id: number, datos: ResultadoProcesar): Observable<Escaneo> {
    return this.http.post<Escaneo>(
      `${this.apiUrl}/escaneos/${id}/procesar/`,
      datos,
    );
  }

  generarVolumen(id: number, datos: ResultadoVolumen): Observable<Escaneo> {
    return this.http.post<Escaneo>(
      `${this.apiUrl}/escaneos/${id}/volumen/`,
      datos,
    );
  }

  aplicarVentilacion(
    id: number,
    datos: ResultadoVentilacion,
  ): Observable<Escaneo> {
    return this.http.post<Escaneo>(
      `${this.apiUrl}/escaneos/${id}/ventilacion/`,
      datos,
    );
  }

  validar(id: number): Observable<ReporteValidacion> {
    return this.http.get<ReporteValidacion>(
      `${this.apiUrl}/escaneos/${id}/validar/`,
    );
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/escaneos/${id}/`);
  }

  historial(): Observable<Escaneo[]> {
    return this.http.get<Escaneo[]>(`${this.apiUrl}/historial/`);
  }

  /** Descarga el modelo 3D como binario (la API exige autenticación). */
  obtenerModelo(id: number, version: Version): Observable<DescargaModelo> {
    const params = new HttpParams().set('version', version);
    return this.http
      .get(`${this.apiUrl}/escaneos/${id}/modelo/`, {
        params,
        responseType: 'arraybuffer',
        observe: 'response',
      })
      .pipe(
        map((respuesta) => ({
          datos: respuesta.body as ArrayBuffer,
          formato: this.formatoDesdeTipo(respuesta.headers.get('Content-Type')),
        })),
      );
  }

  descargar(id: number, formato: FormatoDescarga): Observable<ArchivoDescargado> {
    return this.http
      .get(`${this.apiUrl}/escaneos/${id}/descargar/${formato}/`, {
        responseType: 'blob',
        observe: 'response',
      })
      .pipe(
        map((respuesta) => ({
          blob: respuesta.body as Blob,
          nombre:
            this.nombreDesdeCabecera(respuesta.headers.get('Content-Disposition')) ??
            `ferula.${formato}`,
        })),
      );
  }

  private formatoDesdeTipo(tipo: string | null): string {
    if (!tipo) {
      return 'stl';
    }
    if (tipo.includes('obj')) {
      return 'obj';
    }
    if (tipo.includes('ply')) {
      return 'ply';
    }
    return 'stl';
  }

  private nombreDesdeCabecera(cabecera: string | null): string | null {
    if (!cabecera) {
      return null;
    }
    const coincidencia = /filename="?([^";]+)"?/.exec(cabecera);
    return coincidencia ? coincidencia[1] : null;
  }
}
