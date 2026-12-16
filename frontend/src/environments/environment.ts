/**
 * Configuración por entorno de la SPA.
 *
 * `apiUrl` es la raíz de la API Django. Todos los servicios la importan desde
 * aquí en lugar de repetir la URL, así un cambio de host (o un despliegue)
 * se hace en un solo sitio.
 */
export const environment = {
  apiUrl: 'http://localhost:8000/api',
};
