/**
 * Historial de férulas (ruta /historial): lista las que ya tienen
 * ventilación, muestra su estado de validación (badge Aprobada/No apta)
 * y solo ofrece la descarga STL/3MF cuando la validación fue aprobada.
 */
import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Escaneo, FormatoDescarga } from '../../modelo/escaneo/escaneo.model';
import { EscaneoService } from '../../servicio/escaneo.service';
import { Badge } from 'primeng/badge';
import { ButtonDirective } from 'primeng/button';
import { Table } from 'primeng/table';

@Component({
  selector: 'app-historial',
  imports: [RouterLink, DatePipe, Table, Badge, ButtonDirective],
  templateUrl: './historial.html',
  styleUrl: './historial.css',
})
export class HistorialComponent implements OnInit {
  private readonly escaneosService = inject(EscaneoService);

  readonly escaneos = signal<Escaneo[]>([]);
  readonly cargando = signal(true);

  ngOnInit(): void {
    this.escaneosService.historial().subscribe({
      next: (escaneos) => {
        this.escaneos.set(escaneos);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }

  descargar(id: number, formato: FormatoDescarga): void {
    this.escaneosService.descargar(id, formato).subscribe({
      next: ({ blob, nombre }) => {
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = nombre;
        enlace.click();
        URL.revokeObjectURL(url);
      },
    });
  }
}
