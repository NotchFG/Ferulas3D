import { Injectable, signal } from '@angular/core';

export type ModoTema = 'claro' | 'oscuro';

/**
 * Alterna el tema claro/oscuro de la aplicación.
 *
 * Aplica la clase `app-dark` en `<html>` — el mismo selector que usa PrimeNG
 * (`theme.options.darkModeSelector`) y las variables CSS de `styles.css`,
 * así todos los componentes cambian de tema a la vez y de forma consistente.
 */
@Injectable({ providedIn: 'root' })
export class TemaService {
  private readonly clave = 'ferulas-tema';

  /** true = modo oscuro activo. */
  readonly oscuro = signal(false);

  constructor() {
    const guardado = localStorage.getItem(this.clave) as ModoTema | null;
    const sistema =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    this.aplicar(guardado ? guardado === 'oscuro' : sistema);
  }

  /** Invierte el tema actual y lo recuerda para la próxima visita. */
  alternar(): void {
    this.aplicar(!this.oscuro());
  }

  private aplicar(oscuro: boolean): void {
    this.oscuro.set(oscuro);
    document.documentElement.classList.toggle('app-dark', oscuro);
    // Evita que los controles nativos (date, file, scrollbars) se desincronicen.
    document.documentElement.style.colorScheme = oscuro ? 'dark' : 'light';
    try {
      localStorage.setItem(this.clave, oscuro ? 'oscuro' : 'claro');
    } catch {
      // Almacenamiento no disponible (modo privado, tests): el tema sigue funcionando.
    }
  }
}
