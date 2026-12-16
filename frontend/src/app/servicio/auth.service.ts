import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import {
  Credenciales,
  RegistroPayload,
  RespuestaAuth,
  Usuario,
} from '../modelo/usuario/usuario.model';
import { environment } from '../../environments/environment';

const CLAVE_TOKEN = 'ferulas.token';
const CLAVE_USUARIO = 'ferulas.usuario';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiUrl = environment.apiUrl;

  private readonly _usuario = signal<Usuario | null>(this.leerUsuario());
  readonly usuario = this._usuario.asReadonly();
  readonly autenticado = computed(() => this._usuario() !== null);
  readonly esAdmin = computed(() => this._usuario()?.rol === 'admin');
  readonly nombreMostrado = computed(() => {
    const usuario = this._usuario();
    if (!usuario) {
      return '';
    }
    const nombre = `${usuario.first_name} ${usuario.last_name}`.trim();
    return nombre || usuario.username;
  });

  get token(): string | null {
    return localStorage.getItem(CLAVE_TOKEN);
  }

  login(credenciales: Credenciales): Observable<RespuestaAuth> {
    return this.http
      .post<RespuestaAuth>(`${this.apiUrl}/auth/login/`, credenciales)
      .pipe(tap((respuesta) => this.guardarSesion(respuesta)));
  }

  registrar(datos: RegistroPayload): Observable<RespuestaAuth> {
    return this.http
      .post<RespuestaAuth>(`${this.apiUrl}/auth/registro/`, datos)
      .pipe(tap((respuesta) => this.guardarSesion(respuesta)));
  }

  actualizarPerfil(cambios: Partial<Usuario>): Observable<Usuario> {
    return this.http
      .patch<Usuario>(`${this.apiUrl}/auth/perfil/`, cambios)
      .pipe(tap((usuario) => this.establecerUsuario(usuario)));
  }

  logout(): void {
    // Libera el token en el servidor (no bloquea la salida local).
    this.http
      .post(`${this.apiUrl}/auth/logout/`, {})
      .subscribe({ error: () => undefined });
    this.limpiarSesion();
    this.router.navigate(['/login']);
  }

  limpiarSesion(): void {
    localStorage.removeItem(CLAVE_TOKEN);
    localStorage.removeItem(CLAVE_USUARIO);
    this._usuario.set(null);
  }

  private guardarSesion(respuesta: RespuestaAuth): void {
    localStorage.setItem(CLAVE_TOKEN, respuesta.token);
    this.establecerUsuario(respuesta.usuario);
  }

  private establecerUsuario(usuario: Usuario): void {
    localStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario));
    this._usuario.set(usuario);
  }

  private leerUsuario(): Usuario | null {
    const crudo = localStorage.getItem(CLAVE_USUARIO);
    if (!crudo) {
      return null;
    }
    try {
      return JSON.parse(crudo) as Usuario;
    } catch {
      return null;
    }
  }
}
