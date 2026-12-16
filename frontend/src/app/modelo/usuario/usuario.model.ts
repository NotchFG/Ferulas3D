/**
 * Modelo TS de Usuario (operador clínico) + tipos de autenticación.
 * `RespuestaAuth` es la respuesta de /auth/login/ y /auth/registro/
 * (token de DRF + perfil); `Credenciales` y `RegistroPayload` lo que se envía.
 */
export type Rol = 'operador' | 'admin';

export interface Usuario {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  rol: Rol;
  rol_display: string;
  nombre_completo: string;
  date_joined: string;
}

export interface RespuestaAuth {
  token: string;
  usuario: Usuario;
}

export interface Credenciales {
  username: string;
  password: string;
}

export interface RegistroPayload {
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  password: string;
  password_confirmacion: string;
}
