/**
 * Servicio del catálogo GET /api/catalogos/: lo guarda en un signal para
 * pedirlo una sola vez (asegurar()) y compartirlo entre componentes.
 */
import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Catalogo } from '../modelo/catalogo/catalogo.model';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  private readonly _catalogo = signal<Catalogo | null>(null);
  readonly catalogo = this._catalogo.asReadonly();

  cargar(): Observable<Catalogo> {
    return this.http
      .get<Catalogo>(`${this.apiUrl}/catalogos/`)
      .pipe(tap((catalogo) => this._catalogo.set(catalogo)));
  }

  /** Devuelve el catálogo ya cargado o lo pide la primera vez. */
  asegurar(): Observable<Catalogo> {
    const actual = this._catalogo();
    if (actual) {
      return new Observable<Catalogo>((suscriptor) => {
        suscriptor.next(actual);
        suscriptor.complete();
      });
    }
    return this.cargar();
  }
}
