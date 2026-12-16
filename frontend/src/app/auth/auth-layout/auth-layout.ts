import { Component, inject, input } from '@angular/core';
import { TemaService } from '../../servicio/tema.service';
import { ButtonDirective } from 'primeng/button';

/** Marco centrado para las páginas públicas (login y registro). */
@Component({
  selector: 'app-auth-layout',
  imports: [ButtonDirective],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.css',
})
export class AuthLayoutComponent {
  readonly tema = inject(TemaService);
  readonly titulo = input('Férulas 3D Studio');
  readonly subtitulo = input('');
}
