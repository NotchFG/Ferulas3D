/**
 * Página de registro de operadores. El validador `contrasenasCoinciden`
 * comprueba en el frontend que las dos contraseñas coincidan (el backend
 * también lo valida en RegistroSerializer: doble validación).
 *
 * Nota: este componente NO está enrutado en app.routes.ts (solo /login
 * tiene ruta pública); el alta de usuarios se hace por POST /api/auth/registro/
 * (útil con Insomnia o creando el usuario desde admin de Django).
 */
import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../servicio/auth.service';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { AuthLayoutComponent } from '../auth-layout/auth-layout';

function contrasenasCoinciden(): ValidatorFn {
  return (grupo: AbstractControl): ValidationErrors | null => {
    const password = grupo.get('password')?.value;
    const confirmacion = grupo.get('password_confirmacion')?.value;
    if (password && confirmacion && password !== confirmacion) {
      return { noCoinciden: true };
    }
    return null;
  };
}

@Component({
  selector: 'app-registro',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    AuthLayoutComponent,
    InputText,
    IconField,
    InputIcon,
    ButtonDirective,
  ],
  templateUrl: './registro.html',
  styleUrl: './registro.css',
})
export class RegistroComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly cargando = signal(false);

  readonly formulario = this.fb.nonNullable.group(
    {
      username: ['', [Validators.required, Validators.minLength(3)]],
      email: ['', [Validators.required, Validators.email]],
      first_name: [''],
      last_name: [''],
      password: ['', [Validators.required, Validators.minLength(8)]],
      password_confirmacion: ['', Validators.required],
    },
    { validators: contrasenasCoinciden() },
  );

  invalido(campo: string): boolean {
    const control = this.formulario.get(campo);
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  noCoinciden(): boolean {
    const control = this.formulario.get('password_confirmacion');
    const tocado = !!control && (control.dirty || control.touched);
    return tocado && !!this.formulario.errors?.['noCoinciden'];
  }

  enviar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.cargando.set(true);
    this.auth.registrar(this.formulario.getRawValue()).subscribe({
      next: () => {
        this.cargando.set(false);
        this.router.navigate(['/panel']);
      },
      error: () => this.cargando.set(false),
    });
  }
}
