/**
 * Visor de un escaneo (ruta /escaneos/:id/visor): permite alternar entre
 * las versiones disponibles (original, procesado, con grosor, ventilado)
 * según lo que ya exista en el pipeline; cada cambio recarga el modelo
 * en <app-visor3d>.
 */
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Escaneo, Version } from '../../modelo/escaneo/escaneo.model';
import { EscaneoService } from '../../servicio/escaneo.service';
import { Badge } from 'primeng/badge';
import { ButtonDirective } from 'primeng/button';
import { Visor3dComponent } from '../visor3d/visor3d';

@Component({
  selector: 'app-visor-escaneo',
  imports: [RouterLink, Visor3dComponent, Badge, ButtonDirective],
  templateUrl: './visor-escaneo.html',
  styleUrl: './visor-escaneo.css',
})
export class VisorEscaneoComponent implements OnInit {
  private readonly escaneosService = inject(EscaneoService);
  private readonly ruta = inject(ActivatedRoute);

  readonly escaneo = signal<Escaneo | null>(null);
  readonly version = signal<Version>('original');

  ngOnInit(): void {
    const id = Number(this.ruta.snapshot.paramMap.get('id'));
    const version = this.ruta.snapshot.queryParamMap.get('version') as Version | null;
    if (version) {
      this.version.set(version);
    }
    this.escaneosService.obtener(id).subscribe({
      next: (escaneo) => this.escaneo.set(escaneo),
    });
  }

  cambiar(version: Version): void {
    this.version.set(version);
  }
}
