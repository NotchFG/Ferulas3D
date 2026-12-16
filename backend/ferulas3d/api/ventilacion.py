"""Etapa 3: patrones de ventilación (perforación de la férula).

Jerarquía de clases (herencia):

    PatronVentilacion (clase base abstracta)
      ├── Hexagonal   → panal de hexágonos (patrón por defecto)
      ├── Circular    → orificios redondos
      ├── Rombos      → malla romboidal
      ├── Ranuras     → rendijas longitudinales
      └── Solida      → sin perforar (muestra la pieza completa)

  CATALOGO = {clave: clase} sirve para mirar un patrón por su clave
  (la que llega desde el frontend: "hexagonal", "circular", ...).

AplicadorVentilacion orquesta: calcula filas y columnas alrededor del
brazo, coloca los cortadores y ejecuta la resta booleana con manifold3d.
"""

import numpy as np
import trimesh
from trimesh import repair, smoothing


class PatronVentilacion:
    """Clase base: cada patrón define la forma del orificio y cómo se reparte."""
    clave = ''
    nombre = ''
    descripcion = ''
    tamano_defecto = 10.0
    espaciado_defecto = 4.0
    escalonado = True

    def __init__(self, tamano, espaciado):
        self.tamano = float(tamano)
        self.espaciado = float(espaciado)

    def dimensiones(self):
        """(ancho tangencial, largo axial) del orificio, en mm."""
        raise NotImplementedError

    def pasos(self):
        """(paso tangencial, paso axial) entre centros, en mm."""
        raise NotImplementedError

    def cortador(self, largo_radial):
        """Malla del cortador: eje x = tangencial, y = axial, z = radial."""
        raise NotImplementedError


class Hexagonal(PatronVentilacion):
    clave = 'hexagonal'
    nombre = 'Panal (hexágonos)'
    descripcion = 'El más usado en férulas 3D: buena ventilación y resistencia.'
    tamano_defecto = 10.0
    espaciado_defecto = 3.0

    def _radio(self):
        return self.tamano / np.sqrt(3)

    def dimensiones(self):
        return self.tamano, 2 * self._radio()

    def pasos(self):
        ancho, largo = self.dimensiones()
        return ancho + self.espaciado, 0.75 * largo + 0.866 * self.espaciado

    def cortador(self, largo_radial):
        c = trimesh.creation.cylinder(radius=self._radio(), height=largo_radial, sections=6)
        c.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 6, [0, 0, 1]))
        return c


class Circular(PatronVentilacion):
    clave = 'circular'
    nombre = 'Círculos'
    descripcion = 'Orificios redondos, sin esquinas donde se concentre el esfuerzo.'
    tamano_defecto = 8.0
    espaciado_defecto = 5.0

    def dimensiones(self):
        return self.tamano, self.tamano

    def pasos(self):
        paso = self.tamano + self.espaciado
        return paso, 0.866 * paso

    def cortador(self, largo_radial):
        return trimesh.creation.cylinder(radius=self.tamano / 2, height=largo_radial, sections=24)


class Rombos(PatronVentilacion):
    clave = 'rombos'
    nombre = 'Rombos (malla)'
    descripcion = 'Aspecto de malla; reparte bien la flexión.'
    tamano_defecto = 12.0
    espaciado_defecto = 4.0

    def dimensiones(self):
        return self.tamano, self.tamano

    def pasos(self):
        paso_t = self.tamano + 1.414 * self.espaciado
        return paso_t, paso_t / 2

    def cortador(self, largo_radial):
        return trimesh.creation.cylinder(radius=self.tamano / 2, height=largo_radial, sections=4)


class Ranuras(PatronVentilacion):
    clave = 'ranuras'
    nombre = 'Ranuras longitudinales'
    descripcion = 'Rendijas paralelas al brazo; mantienen la rigidez a lo largo.'
    tamano_defecto = 5.0
    espaciado_defecto = 4.0
    escalonado = False

    def dimensiones(self):
        return self.tamano, 4 * self.tamano

    def pasos(self):
        ancho, largo = self.dimensiones()
        return ancho + self.espaciado, largo + self.espaciado

    def cortador(self, largo_radial):
        ancho, largo = self.dimensiones()
        return trimesh.creation.box(extents=[ancho, largo, largo_radial])


class Solida(PatronVentilacion):
    clave = 'solida'
    nombre = 'Sin ventilación (sólida)'
    descripcion = 'No perfora la pieza.'
    tamano_defecto = 0.0
    espaciado_defecto = 0.0


CATALOGO = {c.clave: c for c in (Hexagonal, Circular, Rombos, Ranuras, Solida)}


def listar_patrones():
    return [
        {
            'clave': c.clave,
            'nombre': c.nombre,
            'descripcion': c.descripcion,
            'tamano': c.tamano_defecto,
            'espaciado': c.espaciado_defecto,
        }
        for c in CATALOGO.values()
    ]


class AplicadorVentilacion:
    """Perfora el sólido con el patrón elegido (resta booleana)."""

    # Margen minimo en los extremos para no debilitar los bordes del corte.
    # Se mantiene pequeno para que el patron cubra practicamente toda la pieza.
    MARGEN_EXTREMOS = 3.0
    MAX_ORIFICIOS = 1500

    def __init__(self, ruta_archivo, clave, tamano, espaciado):
        if clave not in CATALOGO:
            raise ValueError('Patrón de ventilación no válido.')
        if clave != 'solida':
            if not 4 <= tamano <= 25:
                raise ValueError('El tamaño debe estar entre 4 y 25 mm.')
            if not 3 <= espaciado <= 15:
                raise ValueError('La separación debe estar entre 3 y 15 mm.')
        self.clave = clave
        self.patron = CATALOGO[clave](tamano, espaciado)

        malla = trimesh.load(ruta_archivo, force='mesh')
        if not hasattr(malla, 'faces') or len(malla.faces) == 0:
            raise ValueError('El archivo no contiene una malla de triángulos.')
        repair.fix_normals(malla)
        if clave != 'solida' and not malla.is_watertight:
            raise ValueError(
                'El volumen no está cerrado (watertight). Regenera el volumen antes de ventilar.'
            )
        self.original = malla
        self.resultado = malla
        self.reporte = {}

    def _ejes(self):
        v = np.asarray(self.original.vertices)
        centro = v.mean(axis=0)
        _, _, vt = np.linalg.svd(v - centro, full_matrices=False)
        eje = vt[0]  # dirección más larga = eje del brazo
        ref = np.array([1.0, 0.0, 0.0]) if abs(eje[0]) < 0.9 else np.array([0.0, 1.0, 0.0])
        e1 = np.cross(eje, ref)
        e1 /= np.linalg.norm(e1)
        e2 = np.cross(eje, e1)
        return v, centro, eje, e1, e2

    def aplicar(self):
        if self.clave == 'solida':
            self.reporte = {'patron': self.patron.nombre, 'orificios': 0}
            return self.reporte

        v, centro, eje, e1, e2 = self._ejes()
        z = (v - centro) @ eje
        zmin, zmax = float(z.min()), float(z.max())

        dim_t, dim_a = self.patron.dimensiones()
        paso_t, paso_a = self.patron.pasos()

        # Filas a lo largo del brazo, dejando margen en los extremos
        util = (zmax - zmin) - 2 * self.MARGEN_EXTREMOS
        if util < dim_a:
            raise ValueError('La pieza es muy corta para este patrón. Usa un tamaño menor.')
        n_filas = int((util - dim_a) // paso_a) + 1
        sobrante = (util - dim_a) - (n_filas - 1) * paso_a
        z0 = zmin + self.MARGEN_EXTREMOS + dim_a / 2 + sobrante / 2

        # Columnas alrededor del brazo (se reparten parejas en la circunferencia)
        rad_global = np.linalg.norm((v - centro) - np.outer(z, eje), axis=1)
        r_ref = float(rad_global.mean())
        n_cols = int((2 * np.pi * r_ref) // paso_t)
        if n_cols < 3:
            raise ValueError('El brazo es muy delgado para este patrón. Usa un tamaño menor.')
        paso_real = 2 * np.pi * r_ref / n_cols

        if n_filas * n_cols > self.MAX_ORIFICIOS:
            raise ValueError('Demasiados orificios. Aumenta el tamaño o la separación.')

        cortadores = []
        for fila in range(n_filas):
            zc = z0 + fila * paso_a
            ventana = np.abs(z - zc) < max(paso_a, 8.0)
            if ventana.sum() < 10:
                continue
            tramo = v[ventana]

            # Centro de la sección en esta fila
            m = tramo.mean(axis=0)
            perp = (m - centro) - ((m - centro) @ eje) * eje
            base = centro + eje * zc + perp

            rel = tramo - base
            rad = np.linalg.norm(rel - np.outer(rel @ eje, eje), axis=1)
            r_ini = 0.5 * float(rad.min())   # dentro del hueco del brazo
            r_fin = 1.5 * float(rad.max())   # fuera de la pared
            largo_radial = r_fin - r_ini
            r_centro = (r_ini + r_fin) / 2

            base_cortador = self.patron.cortador(largo_radial)
            desfase = 0.5 * paso_real if (self.patron.escalonado and fila % 2) else 0.0

            for k in range(n_cols):
                theta = (k * paso_real + desfase) / r_ref
                radial = np.cos(theta) * e1 + np.sin(theta) * e2
                tang = np.cross(eje, radial)
                T = np.eye(4)
                T[:3, 0] = tang
                T[:3, 1] = eje
                T[:3, 2] = radial
                T[:3, 3] = base + radial * r_centro
                c = base_cortador.copy()
                c.apply_transform(T)
                cortadores.append(c)

        if not cortadores:
            raise ValueError('No se pudo ubicar ningún orificio en la pieza.')

        todos = trimesh.util.concatenate(cortadores)
        try:
            resultado = trimesh.boolean.difference([self.original, todos], engine='manifold')
        except Exception as e:
            raise ValueError(f'No se pudo perforar la malla ({e}). ¿Está instalado manifold3d?')
        if resultado is None or len(resultado.faces) == 0:
            raise ValueError('La perforación no produjo resultado.')

        self.resultado = resultado
        vol_ini = abs(float(self.original.volume))
        vol_fin = abs(float(resultado.volume))
        self.reporte = {
            'patron': self.patron.nombre,
            'tamano_mm': self.patron.tamano,
            'espaciado_mm': self.patron.espaciado,
            'orificios': len(cortadores),
            'filas': n_filas,
            'columnas': n_cols,
            'volumen_final_cm3': round(vol_fin / 1000, 1),
            'reduccion_pct': round((1 - vol_fin / vol_ini) * 100, 1),
            'watertight_final': bool(resultado.is_watertight),
        }
        return self.reporte

    def exportar_stl(self):
        return self.resultado.export(file_type='stl')
