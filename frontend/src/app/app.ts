import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { Toast } from 'primeng/toast';
import { TemaService } from './servicio/tema.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Toast, ConfirmDialog],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  // Inyecta el servicio de tema para que aplique la clase .app-dark
  // (o quitarla) apenas arranca la aplicación.
  readonly tema = inject(TemaService);
}
