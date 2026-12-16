// Punto de arranque de Angular: monta el componente raíz (App)
// con la configuración global (router, HttpClient + interceptors, PrimeNG).
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));
