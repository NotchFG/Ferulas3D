/**
 * Detalle de paciente (ruta /pacientes/:id): datos del paciente, botones
 * editar/eliminar y la lista de sus escaneos con <app-tarjeta-escaneo>.
 * El evento `cambio` de cada tarjeta dispara recargarEscaneos() para que
 * la etapa del pipeline se refleje al instante.
 */
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Escaneo } from '../../modelo/escaneo/escaneo.model';
import { Paciente } from '../../modelo/paciente/paciente.model';
import { EscaneoService } from '../../servicio/escaneo.service';
import { NotificacionService } from '../../servicio/notificacion.service';
import { PacienteService } from '../../servicio/paciente.service';
import { ConfirmationService } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { TarjetaEscaneoComponent } from '../../escaneos/tarjeta-escaneo/tarjeta-escaneo';

@Component({
  selector: 'app-detalle-paciente',
  imports: [RouterLink, TarjetaEscaneoComponent, ButtonDirective],
  templateUrl: './detalle-paciente.html',
  styleUrl: './detalle-paciente.css',
})
export class DetallePacienteComponent implements OnInit {
  private readonly pacientes = inject(PacienteService);
  private readonly escaneosService = inject(EscaneoService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly notificaciones = inject(NotificacionService);
  private readonly confirmation = inject(ConfirmationService);

  readonly paciente = signal<Paciente | null>(null);
  readonly escaneos = signal<Escaneo[]>([]);

  private id = 0;

  ngOnInit(): void {
    this.id = Number(this.ruta.snapshot.paramMap.get('id'));
    this.cargarPaciente();
    this.recargarEscaneos();
  }

  private cargarPaciente(): void {
    this.pacientes.obtener(this.id).subscribe({
      next: (paciente) => this.paciente.set(paciente),
    });
  }

  recargarEscaneos(): void {
    this.escaneosService.listarPorPaciente(this.id).subscribe({
      next: (escaneos) => this.escaneos.set(escaneos),
    });
  }

  iniciales(paciente: Paciente): string {
    return `${paciente.nombres.charAt(0)}${paciente.apellidos.charAt(0)}`.toUpperCase();
  }

  eliminarPaciente(): void {
    const paciente = this.paciente();
    if (!paciente) {
      return;
    }
    this.confirmation.confirm({
      message: `¿Eliminar a ${paciente.nombre_completo}? Se eliminarán sus escaneos y archivos generados.`,
      header: 'Eliminar paciente',
      icon: 'pi pi-exclamation-triangle',
      acceptButtonProps: { label: 'Eliminar', severity: 'danger' },
      rejectButtonProps: { label: 'Cancelar', severity: 'secondary', outlined: true },
      accept: () => {
        this.pacientes.eliminar(paciente.id).subscribe({
          next: () => {
            this.notificaciones.exito('Paciente eliminado correctamente.');
            this.router.navigate(['/pacientes']);
          },
        });
      },
    });
  }
}
