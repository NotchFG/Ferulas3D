"""Motor 3D del pipeline: limpieza/corte de la malla y generación de grosor.

Usa trimesh (carga, reparación, booleanas) + numpy (álgebra de puntos) y
manifold3d como motor de las operaciones booleanas.

Clases:
  - ProcesadorMalla → etapa 1: recorta la malla original según los límites
    de corte elegidos en el laboratorio, la repara y suaviza.
  - GeneradorVolumen → etapa 2: convierte la cáscara limpia en un sólido
    cerrado desplazando los vértices a lo largo de sus normales.

Ambas devuelven un "reporte" (dict) que se guarda en Escaneo.reporte.
"""

import numpy as np
import trimesh
from trimesh import repair, smoothing


class ProcesadorMalla:
    """Limpia, recorta y suaviza una malla 3D obtenida de un escaneo."""

    def __init__(self, ruta_archivo, inicio_corte=0, fin_corte=100):
        malla = trimesh.load(ruta_archivo, force='mesh')
        if not hasattr(malla, 'faces') or len(malla.faces) == 0:
            raise ValueError('El archivo no contiene una malla de triángulos.')

        malla = self._aplicar_corte(malla, inicio_corte, fin_corte)
        if len(malla.faces) == 0:
            raise ValueError('El corte dejó la malla sin caras. Ajusta los límites.')

        self.malla = malla
        self.reporte = {
            'vertices_inicio': int(len(malla.vertices)),
            'caras_inicio': int(len(malla.faces)),
        }

    @staticmethod
    def _eje_principal(malla):
        """Devuelve (centro, eje) del brazo usando el componente de mayor varianza."""
        v = np.asarray(malla.vertices)
        centro = v.mean(axis=0)
        _, _, vt = np.linalg.svd(v - centro, full_matrices=False)
        return centro, vt[0]

    def _aplicar_corte(self, malla, inicio_pct, fin_pct):
        """Recorta la malla a lo largo del eje del brazo, no del eje X."""
        if inicio_pct <= 0 and fin_pct >= 100:
            return malla

        centro, eje = self._eje_principal(malla)
        v = np.asarray(malla.vertices)
        z = (v - centro) @ eje
        zmin, zmax = float(z.min()), float(z.max())
        largo = zmax - zmin

        c_ini = zmin + (inicio_pct / 100.0) * largo
        c_fin = zmin + (fin_pct / 100.0) * largo

        # Caja alineada con el eje del brazo
        ref = np.array([1.0, 0.0, 0.0]) if abs(eje[0]) < 0.9 else np.array([0.0, 1.0, 0.0])
        e2 = np.cross(eje, ref)
        e2 /= np.linalg.norm(e2)
        e3 = np.cross(eje, e2)

        caja = trimesh.creation.box(extents=[largo, largo * 3, largo * 3])
        T = np.eye(4)
        T[:3, 0], T[:3, 1], T[:3, 2] = eje, e2, e3
        T[:3, 3] = centro + eje * ((c_ini + c_fin) / 2.0)
        caja.apply_transform(T)

        try:
            resultado = trimesh.boolean.intersection([malla, caja], engine='manifold')
            if resultado is not None and len(resultado.faces) > 0:
                return resultado
        except Exception:
            pass

        # Fallback: quedarse con las caras cuyo centro cae dentro del rango
        f = np.asarray(malla.faces)
        centros = v[f].mean(axis=1)
        mascara = (np.asarray(centros @ eje) >= c_ini) & (np.asarray(centros @ eje) <= c_fin)
        indices = np.where(mascara)[0]
        if len(indices):
            return malla.submesh([indices], append=True, repair=False)
        return malla

    def reparar(self):
        m = self.malla
        m.merge_vertices()
        m.update_faces(m.nondegenerate_faces())
        m.update_faces(m.unique_faces())
        m.remove_unreferenced_vertices()

        partes = m.split(only_watertight=False)
        self.reporte['partes_descartadas'] = max(len(partes) - 1, 0)
        if len(partes) > 1:
            m = max(partes, key=lambda p: len(p.faces))

        repair.fix_normals(m)
        try:
            repair.fill_holes(m)
        except Exception:
            m.fill_holes()

        m.remove_unreferenced_vertices()
        m.update_faces(m.nondegenerate_faces())

        self.malla = m
        return self

    def suavizar(self, iteraciones=15):
        smoothing.filter_taubin(self.malla, lamb=0.5, nu=0.5, iterations=iteraciones)
        smoothing.filter_taubin(self.malla, lamb=0.3, nu=0.3, iterations=5)
        return self

    def ejecutar(self):
        self.reparar().suavizar()
        self.reporte['vertices_final'] = int(len(self.malla.vertices))
        self.reporte['caras_final'] = int(len(self.malla.faces))
        self.reporte['watertight'] = bool(self.malla.is_watertight)
        return self.reporte

    def exportar_stl(self):
        return self.malla.export(file_type='stl')


class GeneradorVolumen:
    """Convierte la cáscara limpia en un sólido cerrado aplicando grosor por normales."""

    GROSOR_MIN = 3.0
    GROSOR_MAX = 4.5

    def __init__(self, ruta_archivo, grosor_mm=3.5):
        if not (self.GROSOR_MIN <= grosor_mm <= self.GROSOR_MAX):
            raise ValueError(
                f'El grosor debe estar entre {self.GROSOR_MIN} y {self.GROSOR_MAX} mm.'
            )
        malla = trimesh.load(ruta_archivo, force='mesh')
        if not hasattr(malla, 'faces') or len(malla.faces) == 0:
            raise ValueError('El archivo no contiene una malla de triángulos.')
        self.malla = malla
        self.grosor = float(grosor_mm)
        self.solido = None
        self.reporte = {}

    def _orientar_hacia_afuera(self):
        """Si las normales apuntan hacia el interior del brazo, las invierte."""
        v = self.malla.vertices
        radial = np.einsum('ij,ij->i', self.malla.vertex_normals, v - v.mean(axis=0))
        if radial.mean() < 0:
            self.malla.invert()

    def _aristas_de_borde(self):
        """Aristas que pertenecen a una sola cara (el contorno abierto de la cáscara)."""
        m = self.malla
        _, inverso, cuentas = np.unique(
            m.edges_sorted, axis=0, return_inverse=True, return_counts=True
        )
        inverso = inverso.reshape(-1)
        return m.edges[cuentas[inverso] == 1]

    def generar(self):
        self._orientar_hacia_afuera()
        m = self.malla
        v = np.asarray(m.vertices)
        f = np.asarray(m.faces)
        n = len(v)

        exterior = v + self.grosor * np.asarray(m.vertex_normals)

        borde = self._aristas_de_borde()
        a, b = borde[:, 0], borde[:, 1]
        lado_1 = np.column_stack([a, b, b + n])
        lado_2 = np.column_stack([a, b + n, a + n])

        caras = np.vstack([
            f[:, ::-1],
            f + n,
            lado_1,
            lado_2,
        ])
        self.solido = trimesh.Trimesh(
            vertices=np.vstack([v, exterior]), faces=caras, process=False
        )

        smoothing.filter_taubin(self.solido, lamb=0.5, nu=0.5, iterations=5)

        cerrado = bool(self.solido.is_watertight)
        tamano = [round(float(x), 1) for x in self.solido.extents]
        self.reporte = {
            'grosor_mm': self.grosor,
            'aristas_borde': int(len(borde)),
            'watertight_volumen': cerrado,
            'volumen_cm3': round(abs(float(self.solido.volume)) / 1000, 1) if cerrado else None,
            'tamano_mm': tamano,
            'revisar_unidades': bool(max(tamano) < 50 or max(tamano) > 800),
        }
        return self.reporte

    def exportar_stl(self):
        return self.solido.export(file_type='stl')