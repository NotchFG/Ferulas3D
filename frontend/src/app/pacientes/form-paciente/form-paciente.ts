/**
 * Formulario de alta/edición de paciente (rutas /pacientes/nuevo y
 * /pacientes/:id/editar — el mismo componente detecta si hay :id para
 * editar o crear). Validaciones: requeridos + DNI de 8 dígitos (el backend
 * además valida el DNI único por operador y responde con `errores`).
 */
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NotificacionService } from '../../servicio/notificacion.service';
import { PacienteService } from '../../servicio/paciente.service';
import { PacientePayload } from '../../modelo/paciente/paciente.model';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';

@Component({
  selector: 'app-form-paciente',
  imports: [ReactiveFormsModule, RouterLink, InputText, ButtonDirective],
  templateUrl: './form-paciente.html',
  styleUrl: './form-paciente.css',
})
export class FormPacienteComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly pacientes = inject(PacienteService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly notificaciones = inject(NotificacionService);

  readonly id = signal<number | null>(null);
  readonly editando = computed(() => this.id() !== null);
  readonly cargando = signal(false);

  readonly formulario = this.fb.nonNullable.group({
    nombres: ['', Validators.required],
    apellidos: ['', Validators.required],
    dni: ['', [Validators.required, Validators.pattern(/^\d{8}$/)]],
    fecha_nacimiento: [''],
  });

  ngOnInit(): void {
    const parametro = this.ruta.snapshot.paramMap.get('id');
    if (parametro) {
      this.id.set(Number(parametro));
      this.cargar(this.id()!);
    }
  }

  private cargar(id: number): void {
    this.cargando.set(true);
    this.pacientes.obtener(id).subscribe({
      next: (paciente) => {
        this.formulario.patchValue({
          nombres: paciente.nombres,
          apellidos: paciente.apellidos,
          dni: paciente.dni,
          fecha_nacimiento: paciente.fecha_nacimiento ?? '',
        });
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }

  invalido(campo: string): boolean {
    const control = this.formulario.get(campo);
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  enviar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const valor = this.formulario.getRawValue();
    const payload: PacientePayload = {
      nombres: valor.nombres,
      apellidos: valor.apellidos,
      dni: valor.dni,
      fecha_nacimiento: valor.fecha_nacimiento || null,
    };

    this.cargando.set(true);
    const peticion = this.editando()
      ? this.pacientes.actualizar(this.id()!, payload)
      : this.pacientes.crear(payload);

    peticion.subscribe({
      next: (paciente) => {
        this.cargando.set(false);
        this.notificaciones.exito(
          this.editando() ? 'Paciente actualizado correctamente.' : 'Paciente creado correctamente.',
        );
        this.router.navigate(['/pacientes', paciente.id]);
      },
      error: () => this.cargando.set(false),
    });
  }
}
