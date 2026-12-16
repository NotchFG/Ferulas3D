/**
 * Configuración global de la aplicación (inyectada en main.ts).
 * Aquí se registran los "providers" transversales:
 *  - Router con binding de parámetros a inputs de componente.
 *  - HttpClient con los interceptors: errorInterceptor (primero, para que
 *    los errores se notifiquen) y authInterceptor (añade el token).
 *  - Servicios de PrimeNG (toasts y confirmaciones) y el tema Aura
 *    personalizado con el color primario de la app.
 */
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import Aura from '@primeuix/themes/aura';
import { definePreset } from '@primeuix/themes';
import { routes } from './app.routes';
import {
  ConfirmationService,
  MessageService,
} from 'primeng/api';
import { authInterceptor } from './servicio/auth.interceptor';
import { errorInterceptor } from './servicio/error.interceptor';

/**
 * Aura con el primario de la app (#2563eb) en lugar del emerald por defecto,
 * así los botones, enlaces y acentos de PrimeNG coinciden con el resto.
 */
const TemaApp = definePreset(Aura, {
  semantic: {
    primary: {
      color: '#2563eb',
      hoverColor: '#1d4ed8',
      activeColor: '#1e40af',
      contrastColor: '#ffffff',
    },
  },
});

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([errorInterceptor, authInterceptor])),
    MessageService,
    ConfirmationService,
    providePrimeNG({
      theme: {
        preset: TemaApp,
        // El tema oscuro lo gobierna la clase .app-dark en <html>
        // (TemaService) en lugar de prefers-color-scheme del sistema.
        options: { darkModeSelector: '.app-dark' },
      },
      license:
        'eyJpZCI6IjQ5MGQyOGMxLTNlNDAtNGU3NS1hMzk1LWE4MjY4NzZiYWI4YSIsInByb2R1Y3QiOiJwcmltZXVpIiwidGllciI6ImNvbW11bml0eSIsInR5cGUiOiJkZXYiLCJpYXQiOjE3OTMxMTI4MzQsImV4cCI6MTgyNDY0ODgzNH0.CA8hMMakKFkRlYLscThj5_sx7WzNMILCfg-IbdfJpmAxA6JpPATnytPAX-7BBDtwYbfn5_t-h_UnMNfvWfO-Dw',
    }),
  ],
};
