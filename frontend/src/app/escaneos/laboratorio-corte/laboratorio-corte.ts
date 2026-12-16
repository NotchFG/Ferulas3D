import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Escaneo } from '../../modelo/escaneo/escaneo.model';
import { EscaneoService } from '../../servicio/escaneo.service';
import { NotificacionService } from '../../servicio/notificacion.service';
import { Badge } from 'primeng/badge';
import { ButtonDirective } from 'primeng/button';
import { Slider } from 'primeng/slider';
import {
  cargarModelo,
  centrarYEncuadrar,
  crearMaterial,
  detectarEjeBrazo,
} from '../visor3d/geometria3d';

/**
 * Laboratorio de corte: visor 3D con dos planos de recorte en vivo sobre el
 * eje longitudinal del brazo, y envío de los límites al backend para procesar.
 */
@Component({
  selector: 'app-laboratorio-corte',
  imports: [RouterLink, FormsModule, Badge, ButtonDirective, Slider],
  templateUrl: './laboratorio-corte.html',
  styleUrl: './laboratorio-corte.css',
})
export class LaboratorioCorteComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly escaneosService = inject(EscaneoService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly notificaciones = inject(NotificacionService);
  private readonly contenedor = viewChild.required<ElementRef<HTMLDivElement>>('visor');

  readonly escaneo = signal<Escaneo | null>(null);
  readonly estado = signal('Cargando modelo...');
  readonly inicio = signal(0);
  readonly fin = signal(100);
  readonly procesando = signal(false);
  readonly largoTexto = signal('—');
  readonly rangoTexto = signal('0% — 100%');

  private id = 0;
  private escena?: THREE.Scene;
  private camara?: THREE.PerspectiveCamera;
  private renderer?: THREE.WebGLRenderer;
  private controles?: OrbitControls;
  private material?: THREE.MeshStandardMaterial;
  private raiz?: THREE.Object3D;
  private ejeBrazo = new THREE.Vector3(1, 0, 0);
  private centroBrazo = new THREE.Vector3();
  private largoBrazo = 1;
  private extMax = 1;
  private cuadro = 0;
  private listo = false;

  constructor() {
    effect(() => {
      // Reacciona a los deslizadores una vez montada la escena.
      const inicio = this.inicio();
      const fin = this.fin();
      if (this.listo) {
        this.actualizarCorte(inicio, fin);
      }
    });
  }

  ngOnInit(): void {
    this.id = Number(this.ruta.snapshot.paramMap.get('id'));
    this.escaneosService.obtener(this.id).subscribe({
      next: (escaneo) => this.escaneo.set(escaneo),
    });
  }

  ngAfterViewInit(): void {
    this.inicializarEscena();
    this.listo = true;
    this.cargarModelo();
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.cuadro);
    this.controles?.dispose();
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
    window.removeEventListener('resize', this.alRedimensionar);
  }

  // --- Controles de la interfaz -------------------------------------------

  cambiarInicio(valor: number): void {
    const fin = this.fin();
    this.inicio.set(Math.min(valor, fin - 5));
  }

  cambiarFin(valor: number): void {
    const inicio = this.inicio();
    this.fin.set(Math.max(valor, inicio + 5));
  }

  restablecer(): void {
    this.inicio.set(0);
    this.fin.set(100);
  }

  recentrar(): void {
    this.encuadrar();
  }

  procesar(): void {
    this.procesando.set(true);
    this.escaneosService
      .procesar(this.id, { inicio_corte: this.inicio(), fin_corte: this.fin() })
      .subscribe({
        next: (escaneo) => {
          this.procesando.set(false);
          this.notificaciones.exito('Escaneo procesado correctamente.');
          this.router.navigate(['/pacientes', escaneo.paciente]);
        },
        error: () => this.procesando.set(false),
      });
  }

  // --- Escena three.js -----------------------------------------------------

  private inicializarEscena(): void {
    const cont = this.contenedor().nativeElement;
    const escena = new THREE.Scene();
    escena.background = new THREE.Color(0x0f172a);

    const camara = new THREE.PerspectiveCamera(
      45,
      cont.clientWidth / cont.clientHeight,
      0.1,
      10000,
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(cont.clientWidth, cont.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.localClippingEnabled = true;
    cont.appendChild(renderer.domElement);

    escena.add(new THREE.HemisphereLight(0xffffff, 0x3a3a3a, 1.4));
    const luz = new THREE.DirectionalLight(0xffffff, 1.7);
    luz.position.set(1, 1, 1.2);
    escena.add(luz);
    const luz2 = new THREE.DirectionalLight(0xffffff, 0.5);
    luz2.position.set(-1, -0.5, -1);
    escena.add(luz2);

    const controles = new OrbitControls(camara, renderer.domElement);
    controles.enableDamping = true;
    controles.target.set(0, 0, 0);

    this.escena = escena;
    this.camara = camara;
    this.renderer = renderer;
    this.controles = controles;
    this.material = crearMaterial(true);

    window.addEventListener('resize', this.alRedimensionar);
    this.animar();
  }

  private cargarModelo(): void {
    this.escaneosService.obtenerModelo(this.id, 'original').subscribe({
      next: ({ datos, formato }) => {
        try {
          const raiz = cargarModelo(datos, formato, this.material!);
          this.raiz = raiz;
          this.escena?.add(raiz);
          this.extMax = centrarYEncuadrar(raiz);
          this.detectarEje();
          this.encuadrar();
          this.estado.set('Ajusta los deslizadores para delimitar la zona');
          this.actualizarCorte(this.inicio(), this.fin());
        } catch (error) {
          this.estado.set(
            'No se pudo interpretar el modelo: ' +
              (error instanceof Error ? error.message : String(error)),
          );
        }
      },
      error: () => this.estado.set('No se pudo cargar el modelo.'),
    });
  }

  private detectarEje(): void {
    if (!this.raiz) {
      return;
    }
    const deteccion = detectarEjeBrazo(this.raiz);
    this.ejeBrazo = deteccion.eje;
    this.centroBrazo = deteccion.centro;
    this.largoBrazo = deteccion.largo;
    this.extMax = deteccion.extensionMaxima;
  }

  private encuadrar(): void {
    if (!this.raiz || !this.camara || !this.controles) {
      return;
    }
    let perpendicular = new THREE.Vector3().crossVectors(
      this.ejeBrazo,
      new THREE.Vector3(0, 1, 0),
    );
    if (perpendicular.length() < 1e-6) {
      perpendicular = new THREE.Vector3().crossVectors(
        this.ejeBrazo,
        new THREE.Vector3(0, 0, 1),
      );
    }
    perpendicular.normalize();

    const distancia = Math.max(this.extMax * 1.5, 10);
    this.camara.position.copy(perpendicular).multiplyScalar(distancia);
    this.camara.position.y += this.extMax * 0.12;

    this.controles.target.set(0, 0, 0);
    this.camara.near = Math.max(this.extMax / 500, 0.05);
    this.camara.far = this.extMax * 40;
    this.camara.updateProjectionMatrix();
    this.controles.update();
  }

  private actualizarCorte(inicio: number, fin: number): void {
    this.rangoTexto.set(`${inicio}% — ${fin}%`);
    if (!this.raiz || !this.material) {
      return;
    }

    const dInicio = -this.largoBrazo / 2 + (inicio / 100) * this.largoBrazo;
    const dFin = -this.largoBrazo / 2 + (fin / 100) * this.largoBrazo;

    const pInicio = new THREE.Vector3()
      .copy(this.centroBrazo)
      .addScaledVector(this.ejeBrazo, dInicio);
    const pFin = new THREE.Vector3()
      .copy(this.centroBrazo)
      .addScaledVector(this.ejeBrazo, dFin);

    // three.js descarta los puntos con distancia firmada negativa: la normal
    // debe apuntar hacia la mitad que se conserva.
    const planoA = new THREE.Plane().setFromNormalAndCoplanarPoint(
      this.ejeBrazo.clone(),
      pInicio,
    );
    const planoB = new THREE.Plane().setFromNormalAndCoplanarPoint(
      this.ejeBrazo.clone().negate(),
      pFin,
    );
    this.material.clippingPlanes = [planoA, planoB];
    this.material.needsUpdate = true;

    this.largoTexto.set(
      `${(((fin - inicio) / 100) * this.largoBrazo).toFixed(1)} mm`,
    );
  }

  private readonly alRedimensionar = (): void => {
    const cont = this.contenedor().nativeElement;
    if (!this.camara || !this.renderer) {
      return;
    }
    this.camara.aspect = cont.clientWidth / cont.clientHeight;
    this.camara.updateProjectionMatrix();
    this.renderer.setSize(cont.clientWidth, cont.clientHeight);
  };

  private animar = (): void => {
    this.cuadro = requestAnimationFrame(this.animar);
    this.controles?.update();
    if (this.renderer && this.escena && this.camara) {
      this.renderer.render(this.escena, this.camara);
    }
  };
}
