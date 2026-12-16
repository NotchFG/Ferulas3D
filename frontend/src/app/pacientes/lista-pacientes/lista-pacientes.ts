/**
 * Lista de pacientes (ruta /pacientes): buscador por nombre/DNI, filtro por
 * zona y orden — todo vuelve a consultar la API (?q=&zona=&orden=).
 * Usa <p-table> de PrimeNG con paginación client-side y ConfirmDialog
 * para no borrar accidentalmente (los escaneos se borran en cascada).
 */
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CatalogoService } from '../../servicio/catalogo.service';
import { NotificacionService } from '../../servicio/notificacion.service';
import { PacienteService } from '../../servicio/paciente.service';
import { Paciente } from '../../modelo/paciente/paciente.model';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { BadgeModule } from 'primeng/badge';
import { CommonModule, DecimalPipe, DatePipe } from '@angular/common';

@Component({
  selector: 'app-lista-pacientes',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    InputText,
    Select,
    ButtonDirective,
    TableModule,
    BadgeModule,
  ],
  templateUrl: './lista-pacientes.html',
  styleUrl: './lista-pacientes.css',
})
export class ListaPacientesComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly pacientesService = inject(PacienteService);
  private readonly catalogo = inject(CatalogoService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly confirmation = inject(ConfirmationService);

  readonly pacientes = signal<Paciente[]>([]);
  readonly cargando = signal(true);
  readonly zonas = computed(() => this.catalogo.catalogo()?.zonas ?? []);

  readonly ordenes = [
    { valor: 'nombre', etiqueta: 'Nombre' },
    { valor: 'recientes', etiqueta: 'Más recientes' },
    { valor: 'antiguos', etiqueta: 'Más antiguos' },
  ];

  readonly filtros = this.fb.nonNullable.group({
    q: [''],
    zona: [''],
    orden: ['nombre'],
  });

  readonly hayFiltros = computed(() => {
    const valor = this.filtros.getRawValue();
    return !!valor.q || !!valor.zona || valor.orden !== 'nombre';
  });

  ngOnInit(): void {
    this.catalogo.asegurar().subscribe({ error: () => undefined });
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    const { q, zona, orden } = this.filtros.getRawValue();
    this.pacientesService
      .listar({
        q,
        zona,
        orden: orden as 'nombre' | 'recientes' | 'antiguos',
      })
      .subscribe({
        next: (pacientes) => {
          this.pacientes.set(pacientes);
          this.cargando.set(false);
        },
        error: () => this.cargando.set(false),
      });
  }

  limpiar(): void {
    this.filtros.reset({ q: '', zona: '', orden: 'nombre' });
    this.cargar();
  }

  iniciales(paciente: Paciente): string {
    return `${paciente.nombres.charAt(0)}${paciente.apellidos.charAt(0)}`.toUpperCase();
  }

  eliminar(paciente: Paciente): void {
    this.confirmation.confirm({
      message: `¿Eliminar a ${paciente.nombre_completo}? Se borrarán también sus ${paciente.total_escaneos} escaneo(s).`,
      header: 'Eliminar paciente',
      icon: 'pi pi-exclamation-triangle',
      acceptButtonProps: { label: 'Eliminar', severity: 'danger' },
      rejectButtonProps: { label: 'Cancelar', severity: 'secondary', outlined: true },
      accept: () => {
        this.pacientesService.eliminar(paciente.id).subscribe({
          next: () => {
            this.notificaciones.exito('Paciente eliminado correctamente.');
            this.pacientesService
              .listar({
                q: this.filtros.getRawValue().q,
                zona: this.filtros.getRawValue().zona,
                orden: this.filtros.getRawValue().orden as 'nombre' | 'recientes' | 'antiguos',
              })
              .subscribe((actualizados) => this.pacientes.set(actualizados));
          },
          error: () => this.notificaciones.error('No se pudo eliminar el paciente.'),
        });
      },
    });
  }
}
