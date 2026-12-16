/**
 * Utilidades de geometría three.js compartidas por los visores
 * (visor3d y laboratorio-corte):
 *
 *  - crearMaterial/cargarModelo: binario de la API → objeto 3D renderizable.
 *  - posicionesMundo/cajaDe/centrarYEncuadrar: encuadre automático del modelo.
 *  - detectarEjeBrazo: halla el eje longitudinal del brazo con el autovector
 *    principal de la matriz de covarianza — el mismo criterio matemático
 *    (SVD) que usa el backend en procesamiento.py, para que los planos de
 *    corte del laboratorio coincidan con los cortes reales.
 */
import * as THREE from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { PLYLoader } from 'three/examples/jsm/loaders/PLYLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';

export function crearMaterial(conRecorte = false): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0xe8c4a8,
    roughness: 0.55,
    metalness: 0.08,
    side: THREE.DoubleSide,
    clippingPlanes: conRecorte ? [] : [],
  });
}

/** Convierte el binario descargado de la API en un objeto three.js. */
export function cargarModelo(
  datos: ArrayBuffer,
  formato: string,
  material: THREE.Material,
): THREE.Object3D {
  const tipo = (formato || '').toLowerCase();

  if (tipo === 'stl') {
    const geometria = new STLLoader().parse(datos);
    if (!geometria.attributes['normal']) {
      geometria.computeVertexNormals();
    }
    return new THREE.Mesh(geometria, material);
  }

  if (tipo === 'ply') {
    const geometria = new PLYLoader().parse(datos);
    if (!geometria.attributes['normal']) {
      geometria.computeVertexNormals();
    }
    return new THREE.Mesh(geometria, material);
  }

  if (tipo === 'obj') {
    const texto = new TextDecoder().decode(datos);
    const grupo = new OBJLoader().parse(texto);
    grupo.traverse((hijo) => {
      const malla = hijo as THREE.Mesh;
      if (malla.isMesh) {
        if (!malla.geometry.attributes['normal']) {
          malla.geometry.computeVertexNormals();
        }
        malla.material = material;
      }
    });
    return grupo;
  }

  throw new Error(`Formato no soportado: ${formato}`);
}

/** Todas las posiciones del objeto en coordenadas de mundo. */
export function posicionesMundo(objeto: THREE.Object3D): number[] {
  objeto.updateMatrixWorld(true);
  const salida: number[] = [];
  objeto.traverse((o) => {
    const malla = o as THREE.Mesh;
    if (malla.isMesh && malla.geometry?.attributes?.['position']) {
      const arreglo = malla.geometry.attributes['position'].array;
      const m = malla.matrixWorld.elements;
      for (let i = 0; i < arreglo.length; i += 3) {
        const x = arreglo[i];
        const y = arreglo[i + 1];
        const z = arreglo[i + 2];
        salida.push(
          m[0] * x + m[4] * y + m[8] * z + m[12],
          m[1] * x + m[5] * y + m[9] * z + m[13],
          m[2] * x + m[6] * y + m[10] * z + m[14],
        );
      }
    }
  });
  return salida;
}

export interface Caja {
  min: number[];
  max: number[];
}

export function cajaDe(posiciones: number[]): Caja {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < posiciones.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const valor = posiciones[i + k];
      if (valor < min[k]) {
        min[k] = valor;
      }
      if (valor > max[k]) {
        max[k] = valor;
      }
    }
  }
  return { min, max };
}

/** Centra el objeto en el origen y devuelve su dimensión mayor. */
export function centrarYEncuadrar(objeto: THREE.Object3D): number {
  const posiciones = posicionesMundo(objeto);
  const { min, max } = cajaDe(posiciones);
  const centro = new THREE.Vector3(
    (min[0] + max[0]) / 2,
    (min[1] + max[1]) / 2,
    (min[2] + max[2]) / 2,
  );
  objeto.position.sub(centro);
  objeto.updateMatrixWorld(true);
  return Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
}

export interface EjeBrazo {
  centro: THREE.Vector3;
  eje: THREE.Vector3;
  largo: number;
  extensionMaxima: number;
}

/**
 * Detecta el eje longitudinal del brazo con el autovector principal de la
 * matriz de covarianza (iteración de potencia). Mismo criterio que el backend.
 */
export function detectarEjeBrazo(objeto: THREE.Object3D): EjeBrazo {
  const posiciones = posicionesMundo(objeto);
  const n = posiciones.length / 3;

  const centro = new THREE.Vector3();
  for (let i = 0; i < posiciones.length; i += 3) {
    centro.x += posiciones[i];
    centro.y += posiciones[i + 1];
    centro.z += posiciones[i + 2];
  }
  centro.divideScalar(n);

  const { min, max } = cajaDe(posiciones);
  const extensionMaxima = Math.max(
    max[0] - min[0],
    max[1] - min[1],
    max[2] - min[2],
  );

  let xx = 0;
  let yy = 0;
  let zz = 0;
  let xy = 0;
  let xz = 0;
  let yz = 0;
  for (let i = 0; i < posiciones.length; i += 3) {
    const dx = posiciones[i] - centro.x;
    const dy = posiciones[i + 1] - centro.y;
    const dz = posiciones[i + 2] - centro.z;
    xx += dx * dx;
    yy += dy * dy;
    zz += dz * dz;
    xy += dx * dy;
    xz += dx * dz;
    yz += dy * dz;
  }

  const eje = new THREE.Vector3(1, 0, 0);
  for (let iteracion = 0; iteracion < 64; iteracion++) {
    const nx = xx * eje.x + xy * eje.y + xz * eje.z;
    const ny = xy * eje.x + yy * eje.y + yz * eje.z;
    const nz = xz * eje.x + yz * eje.y + zz * eje.z;
    eje.set(nx, ny, nz);
    if (eje.length() < 1e-9) {
      eje.set(1, 0, 0);
      break;
    }
    eje.normalize();
  }
  // Orientación estable para que el eje no gire entre recargas.
  if (eje.x < 0 || (Math.abs(eje.x) < 1e-6 && eje.y < 0)) {
    eje.negate();
  }

  let minimo = Infinity;
  let maximo = -Infinity;
  for (let i = 0; i < posiciones.length; i += 3) {
    const d =
      (posiciones[i] - centro.x) * eje.x +
      (posiciones[i + 1] - centro.y) * eje.y +
      (posiciones[i + 2] - centro.z) * eje.z;
    if (d < minimo) {
      minimo = d;
    }
    if (d > maximo) {
      maximo = d;
    }
  }

  return { centro, eje, largo: maximo - minimo, extensionMaxima };
}
