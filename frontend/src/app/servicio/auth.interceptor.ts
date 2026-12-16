import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';

const RUTAS_PUBLICAS = ['/auth/login/', '/auth/registro/'];

/** Añade la cabecera "Authorization: Token <clave>" a cada petición privada. */
export const authInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  const token = inject(AuthService).token;
  const publica = RUTAS_PUBLICAS.some((ruta) => peticion.url.includes(ruta));

  if (!token || publica) {
    return siguiente(peticion);
  }
  return siguiente(
    peticion.clone({ setHeaders: { Authorization: `Token ${token}` } }),
  );
};
