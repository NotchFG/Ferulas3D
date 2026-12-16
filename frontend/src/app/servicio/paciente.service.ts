/**
 * Servicio HTTP de pacientes → endpoints de /api/pacientes/.
 * Cada método devuelve un Observable con el JSON ya tipado como `Paciente`.
 * La autenticación (token) la añade el authInterceptor, no este servicio.
 */
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  FiltrosPaciente,
  Paciente,
  PacientePayload,
} from '../modelo/paciente/paciente.model';
import { RespuestaPaginada } from '../modelo/escaneo/escaneo.model';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class PacienteService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  listar(filtros: FiltrosPaciente = {}): Observable<Paciente[]> {
    let params = new HttpParams().set('page_size', '200');
    if (filtros.q) {
      params = params.set('q', filtros.q);
    }
    if (filtros.zona) {
      params = params.set('zona', filtros.zona);
    }
    if (filtros.orden) {
      params = params.set('orden', filtros.orden);
    }
    return this.http
      .get<RespuestaPaginada<Paciente>>(`${this.apiUrl}/pacientes/`, { params })
      .pipe(map((respuesta) => respuesta.results));
  }

  obtener(id: number): Observable<Paciente> {
    return this.http.get<Paciente>(`${this.apiUrl}/pacientes/${id}/`);
  }

  crear(payload: PacientePayload): Observable<Paciente> {
    return this.http.post<Paciente>(`${this.apiUrl}/pacientes/`, payload);
  }

  actualizar(id: number, payload: PacientePayload): Observable<Paciente> {
    return this.http.put<Paciente>(`${this.apiUrl}/pacientes/${id}/`, payload);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/pacientes/${id}/`);
  }
}
