/**
 * Barra de navegación superior de las páginas privadas (dentro de Shell):
 * enlaces a Panel/Pacientes/Historial, botón de tema claro-oscuro,
 * chip del usuario y logout. Se oculta en móvil hasta pulsar el hamburgesa.
 */
import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../servicio/auth.service';
import { TemaService } from '../../servicio/tema.service';
import { ButtonDirective } from 'primeng/button';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, ButtonDirective],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class NavbarComponent {
  readonly auth = inject(AuthService);
  readonly tema = inject(TemaService);
  readonly abierto = signal(false);

  inicial(): string {
    const usuario = this.auth.usuario();
    const base = usuario?.username ?? '?';
    return base.charAt(0);
  }

  cerrar(): void {
    this.abierto.set(false);
  }

  salir(): void {
    this.auth.logout();
  }
}
