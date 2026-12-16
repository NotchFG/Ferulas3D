/**
 * Tarjeta de un escaneo (componente reutilizado en detalle-paciente):
 * muestra la etapa alcanzada y los controles para avanzar el pipeline:
 * generar volumen (grosor) → aplicar ventilación (patrón) → descargar.
 * Cada acción emite `cambio` para que el padre recargue la lista.
 */
import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { Badge } from 'primeng/badge';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { Escaneo, FormatoDescarga } from '../../modelo/escaneo/escaneo.model';
import { Patron } from '../../modelo/catalogo/catalogo.model';
import { CatalogoService } from '../../servicio/catalogo.service';
import { EscaneoService } from '../../servicio/escaneo.service';
import { NotificacionService } from '../../servicio/notificacion.service';

@Component({
  selector: 'app-tarjeta-escaneo',
  imports: [
    RouterLink,
    DatePipe,
    FormsModule,
    ButtonDirective,
    InputText,
    Select,
    Badge,
  ],
  templateUrl: './tarjeta-escaneo.html',
  styleUrl: './tarjeta-escaneo.css',
})
export class TarjetaEscaneoComponent {
  private readonly escaneos = inject(EscaneoService);
  private readonly catalogo = inject(CatalogoService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly confirmation = inject(ConfirmationService);

  readonly escaneo = input.required<Escaneo>();
  readonly cambio = output<void>();

  readonly grosor = signal(3.5);
  readonly patron = signal('hexagonal');
  readonly tamano = signal(10);
  readonly espaciado = signal(4);
  readonly ocupado = signal<string | null>(null);

  readonly patrones = computed<Patron[]>(
    () => this.catalogo.catalogo()?.patrones ?? [],
  );
  readonly esSolida = computed(() => this.patron() === 'solida');
  readonly rangoGrosor = computed(
    () => this.catalogo.catalogo()?.grosor ?? { min: 3, max: 4.5, defecto: 3.5 },
  );

  constructor() {
    this.catalogo.asegurar().subscribe({
      next: (catalogo) => {
        this.grosor.set(catalogo.grosor.defecto);
        this.aplicarPatron('hexagonal');
      },
      error: () => undefined,
    });
  }

  cambiarPatron(clave: string): void {
    this.patron.set(clave);
    this.aplicarPatron(clave);
  }

  private aplicarPatron(clave: string): void {
    const patron = this.patrones().find((p) => p.clave === clave);
    if (patron && clave !== 'solida') {
      this.tamano.set(patron.tamano);
      this.espaciado.set(patron.espaciado);
    }
  }

  private ejecutar(
    clave: string,
    peticion: ReturnType<EscaneoService['procesar']>,
    mensaje: string,
  ): void {
    this.ocupado.set(clave);
    peticion.subscribe({
      next: () => {
        this.ocupado.set(null);
        this.notificaciones.exito(mensaje);
        this.cambio.emit();
      },
      error: () => this.ocupado.set(null),
    });
  }

  generarVolumen(): void {
    this.ejecutar(
      'volumen',
      this.escaneos.generarVolumen(this.escaneo().id, { grosor: this.grosor() }),
      'Volumen generado correctamente.',
    );
  }

  aplicarVentilacion(): void {
    const cuerpo = this.esSolida()
      ? { patron: this.patron() }
      : { patron: this.patron(), tamano: this.tamano(), espaciado: this.espaciado() };
    this.ejecutar(
      'ventilacion',
      this.escaneos.aplicarVentilacion(this.escaneo().id, cuerpo),
      'Ventilación aplicada y validada.',
    );
  }

  eliminar(): void {
    const actual = this.escaneo();
    this.confirmation.confirm({
      message: `¿Eliminar el escaneo de ${actual.zona_display}? Se borrarán el archivo original y todos los derivados.`,
      header: 'Eliminar escaneo',
      icon: 'pi pi-exclamation-triangle',
      acceptButtonProps: { label: 'Eliminar', severity: 'danger' },
      rejectButtonProps: { label: 'Cancelar', severity: 'secondary', outlined: true },
      accept: () => {
        this.escaneos.eliminar(actual.id).subscribe({
          next: () => {
            this.notificaciones.exito('Escaneo eliminado correctamente.');
            this.cambio.emit();
          },
        });
      },
    });
  }

  descargar(formato: FormatoDescarga): void {
    this.escaneos.descargar(this.escaneo().id, formato).subscribe({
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

  estaOcupado(clave: string): boolean {
    return this.ocupado() === clave;
  }
}
