/**
 * Panel principal (ruta /panel, tras iniciar sesión): saludo al usuario,
 * dos accesos directos (pacientes / historial) y el esquema de 5 pasos
 * del flujo de trabajo de una férula.
 */
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../servicio/auth.service';

@Component({
  selector: 'app-panel',
  imports: [RouterLink],
  templateUrl: './panel.html',
  styleUrl: './panel.css',
})
export class PanelComponent {
  readonly auth = inject(AuthService);

  readonly pasos = [
    { numero: 1, texto: 'Registrar paciente' },
    { numero: 2, texto: 'Importar escaneo 3D' },
    { numero: 3, texto: 'Ajustar zona de corte' },
    { numero: 4, texto: 'Generar y ventilar' },
    { numero: 5, texto: 'Descargar STL / 3MF' },
  ];
}
