/**
 * Modelo TS de Paciente.
 * `Paciente` refleja el JSON que devuelve la API (serializador PacienteSerializer);
 * `PacientePayload` es lo que el formulario envía al crear/editar;
 * `FiltrosPaciente` son los query params de búsqueda (?q=, ?zona=, ?orden=).
 */
export interface Paciente {
  id: number;
  nombres: string;
  apellidos: string;
  dni: string;
  fecha_nacimiento: string | null;
  creado: string;
  nombre_completo: string;
  total_escaneos: number;
}

export interface PacientePayload {
  nombres: string;
  apellidos: string;
  dni: string;
  fecha_nacimiento: string | null;
}

export interface FiltrosPaciente {
  q?: string;
  zona?: string;
  orden?: 'nombre' | 'recientes' | 'antiguos';
}
