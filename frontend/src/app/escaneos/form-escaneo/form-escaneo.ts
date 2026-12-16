/**
 * Formulario de subida de escaneo (ruta /pacientes/:id/escaneos/nuevo).
 * Elige zona anatómica + archivo (.obj/.stl/.ply) y lo envía como
 * FormData a POST /api/pacientes/{id}/escaneos/ (multipart/form-data).
 */
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Paciente } from '../../modelo/paciente/paciente.model';
import { Zona } from '../../modelo/escaneo/escaneo.model';
import { CatalogoService } from '../../servicio/catalogo.service';
import { EscaneoService } from '../../servicio/escaneo.service';
import { NotificacionService } from '../../servicio/notificacion.service';
import { PacienteService } from '../../servicio/paciente.service';
import { ButtonDirective } from 'primeng/button';
import { Select } from 'primeng/select';

@Component({
  selector: 'app-form-escaneo',
  imports: [ReactiveFormsModule, RouterLink, Select, ButtonDirective],
  templateUrl: './form-escaneo.html',
  styleUrl: './form-escaneo.css',
})
export class FormEscaneoComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly escaneosService = inject(EscaneoService);
  private readonly pacientes = inject(PacienteService);
  private readonly catalogo = inject(CatalogoService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly notificaciones = inject(NotificacionService);

  readonly pacienteId = signal(0);
  readonly paciente = signal<Paciente | null>(null);
  readonly archivo = signal<File | null>(null);
  readonly cargando = signal(false);
  readonly zonas = computed(() => this.catalogo.catalogo()?.zonas ?? []);

  readonly formulario = this.fb.nonNullable.group({
    zona: ['antebrazo', Validators.required],
  });

  ngOnInit(): void {
    this.pacienteId.set(Number(this.ruta.snapshot.paramMap.get('id')));
    this.catalogo.asegurar().subscribe({ error: () => undefined });
    this.pacientes.obtener(this.pacienteId()).subscribe({
      next: (paciente) => this.paciente.set(paciente),
    });
  }

  onArchivo(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    this.archivo.set(entrada.files?.[0] ?? null);
  }

  enviar(): void {
    const archivo = this.archivo();
    if (!archivo) {
      this.notificaciones.aviso('Selecciona un archivo .obj, .stl o .ply.');
      return;
    }
    this.cargando.set(true);
    this.escaneosService
      .crear(this.pacienteId(), this.formulario.getRawValue().zona as Zona, archivo)
      .subscribe({
        next: () => {
          this.cargando.set(false);
          this.notificaciones.exito('Escaneo importado correctamente.');
          this.router.navigate(['/pacientes', this.pacienteId()]);
        },
        error: () => this.cargando.set(false),
      });
  }
}
