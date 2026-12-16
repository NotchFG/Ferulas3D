import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { NotificacionService } from './notificacion.service';

function extraerMensaje(error: HttpErrorResponse): string {
  if (error.status === 0) {
    return 'No se pudo conectar con el servidor. Verifica que la API esté en marcha.';
  }

  const cuerpo = error.error;
  if (cuerpo && typeof cuerpo === 'object') {
    if (typeof cuerpo.detail === 'string') {
      return cuerpo.detail;
    }
    // Errores de campo: { campo: ["mensaje", ...] }
    const errores = (cuerpo as { errores?: Record<string, unknown> }).errores;
    if (errores) {
      const primerValor = Object.values(errores)[0];
      if (Array.isArray(primerValor) && primerValor.length) {
        return String(primerValor[0]);
      }
      if (typeof primerValor === 'string') {
        return primerValor;
      }
    }
  }

  if (error.status === 401) {
    return 'Tu sesión expiró. Vuelve a iniciar sesión.';
  }
  if (error.status === 403) {
    return 'No tienes permiso para realizar esta acción.';
  }
  if (error.status === 404) {
    return 'El recurso solicitado no existe.';
  }
  return 'Ocurrió un error inesperado. Inténtalo de nuevo.';
}

/** Traduce los errores HTTP a notificaciones legibles para el usuario. */
export const errorInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  const notificaciones = inject(NotificacionService);

  return siguiente(peticion).pipe(
    catchError((error: HttpErrorResponse) => {
      if (peticion.url.includes('/auth/login/') && error.status === 401) {
        notificaciones.error('Usuario o contraseña incorrectos.');
        return throwError(() => error);
      }
      notificaciones.error(extraerMensaje(error));
      return throwError(() => error);
    }),
  );
};
