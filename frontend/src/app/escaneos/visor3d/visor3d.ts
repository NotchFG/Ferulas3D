import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Version } from '../../modelo/escaneo/escaneo.model';
import { EscaneoService } from '../../servicio/escaneo.service';
import { crearMaterial, cargarModelo } from './geometria3d';

/**
 * Visor 3D reutilizable. Descarga el modelo desde la API (con autenticación)
 * y lo renderiza con three.js.
 */
@Component({
  selector: 'app-visor3d',
  templateUrl: './visor3d.html',
  styleUrl: './visor3d.css',
})
export class Visor3dComponent implements AfterViewInit, OnDestroy {
  private readonly escaneos = inject(EscaneoService);
  private readonly contenedor = viewChild.required<ElementRef<HTMLDivElement>>('contenedor');

  readonly escaneoId = input.required<number>();
  readonly version = input<Version>('original');
  readonly altura = input<number>(500);
  readonly leyenda = input<string>(
    'Click izquierdo: rotar · Rueda: zoom · Click derecho: mover',
  );

  readonly estado = signal('Cargando modelo...');

  private escena?: THREE.Scene;
  private camara?: THREE.PerspectiveCamera;
  private renderer?: THREE.WebGLRenderer;
  private controles?: OrbitControls;
  private material?: THREE.MeshStandardMaterial;
  private objeto?: THREE.Object3D;
  private cuadro = 0;
  private listo = false;

  constructor() {
    effect(() => {
      const id = this.escaneoId();
      const version = this.version();
      if (this.listo) {
        this.cargar(id, version);
      }
    });
  }

  ngAfterViewInit(): void {
    this.inicializarEscena();
    this.listo = true;
    this.cargar(this.escaneoId(), this.version());
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.cuadro);
    this.controles?.dispose();
    this.liberarObjeto();
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }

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
    cont.appendChild(renderer.domElement);

    escena.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.3));
    const luz = new THREE.DirectionalLight(0xffffff, 1.5);
    luz.position.set(1, 1, 1);
    escena.add(luz);
    const luz2 = new THREE.DirectionalLight(0xffffff, 0.5);
    luz2.position.set(-1, -0.5, -1);
    escena.add(luz2);

    const controles = new OrbitControls(camara, renderer.domElement);
    controles.enableDamping = true;

    this.escena = escena;
    this.camara = camara;
    this.renderer = renderer;
    this.controles = controles;
    this.material = crearMaterial();

    window.addEventListener('resize', this.alRedimensionar);
    this.animar();
  }

  private cargar(id: number, version: Version): void {
    this.estado.set('Cargando modelo...');
    this.liberarObjeto();

    this.escaneos.obtenerModelo(id, version).subscribe({
      next: ({ datos, formato }) => {
        try {
          const objeto = cargarModelo(datos, formato, this.material!);
          this.objeto = objeto;
          this.escena?.add(objeto);
          this.ajustarVista(objeto);
        } catch (error) {
          this.estado.set(
            'No se pudo interpretar el modelo: ' +
              (error instanceof Error ? error.message : String(error)),
          );
        }
      },
      error: () => {
        this.estado.set('No se pudo cargar el modelo.');
      },
    });
  }

  private ajustarVista(objeto: THREE.Object3D): void {
    const caja = new THREE.Box3().setFromObject(objeto);
    const centro = caja.getCenter(new THREE.Vector3());
    const tamano = caja.getSize(new THREE.Vector3());
    objeto.position.sub(centro);

    const maximo = Math.max(tamano.x, tamano.y, tamano.z) || 1;
    const camara = this.camara!;
    camara.position.set(0, 0, maximo * 2);
    camara.near = maximo / 100;
    camara.far = maximo * 100;
    camara.updateProjectionMatrix();
    this.controles?.update();

    this.estado.set(
      `Tamaño: ${tamano.x.toFixed(1)} × ${tamano.y.toFixed(1)} × ${tamano.z.toFixed(1)} mm`,
    );
  }

  private liberarObjeto(): void {
    if (!this.objeto) {
      return;
    }
    this.escena?.remove(this.objeto);
    this.objeto.traverse((hijo) => {
      const malla = hijo as THREE.Mesh;
      if (malla.isMesh) {
        malla.geometry.dispose();
      }
    });
    this.objeto = undefined;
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
