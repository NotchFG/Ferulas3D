import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from '../navbar/navbar';

/** Estructura de las páginas privadas: barra de navegación + contenido + pie. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, NavbarComponent],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class ShellComponent {}
