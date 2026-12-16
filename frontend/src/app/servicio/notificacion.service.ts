import { Injectable, inject } from '@angular/core';
import { MessageService } from 'primeng/api';

export type TipoNotificacion = 'success' | 'error' | 'info' | 'warning';

/**
 * Sustituye al sistema de `messages` de Django: los componentes y el
 * interceptor de errores publican avisos que se muestran como toasts de
 * PrimeNG (`<p-toast/>`) a través del `MessageService`.
 */
@Injectable({ providedIn: 'root' })
export class NotificacionService {
  private readonly messages = inject(MessageService);

  exito(texto: string): void {
    this.agregar('success', texto);
  }

  error(texto: string): void {
    this.agregar('error', texto);
  }

  info(texto: string): void {
    this.agregar('info', texto);
  }

  aviso(texto: string): void {
    this.agregar('warning', texto);
  }

  private agregar(tipo: TipoNotificacion, texto: string): void {
    const severidad: Record<TipoNotificacion, string> = {
      success: 'success',
      error: 'error',
      info: 'info',
      warning: 'warn',
    };
    this.messages.add({
      severity: severidad[tipo],
      detail: texto,
      life: 6000,
    });
  }
}
