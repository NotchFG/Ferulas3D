"""Etapa 4: validación de impresibilidad de la férula final.

ValidadorFerula carga la malla ventilada y ejecuta 8 chequeos
(estanqueidad, orientación, volumen, pieza única, triángulos degenerados,
cabe en la cama, unidades coherentes, peso en triángulos).

Resultado: {'aprobado': bool, 'checks': [...], ...}
  - 'fail' en cualquier chequeo → la pieza NO se puede exportar.
  - 'warn' → advertencias que no bloquean la descarga.
"""

import trimesh


class ValidadorFerula:
    """Revisa que la malla final sea imprimible antes de exportarla."""

    CAMA_MM = (220, 220, 250)       # volumen de impresión por defecto (mm)
    MAX_TRIANGULOS = 1_000_000

    def __init__(self, ruta_archivo):
        self.malla = trimesh.load(ruta_archivo, force='mesh')

    def validar(self):
        m = self.malla
        checks = []

        def agregar(nombre, estado, detalle):
            checks.append({'nombre': nombre, 'estado': estado, 'detalle': detalle})

        # 1. Estanqueidad
        cerrada = bool(m.is_watertight)
        agregar(
            'Malla cerrada (watertight)',
            'ok' if cerrada else 'fail',
            'Sin fisuras ni aristas abiertas.' if cerrada
            else 'Tiene aristas abiertas: el slicer puede fallar al laminar.',
        )

        # 2. Orientación de caras
        orientada = bool(m.is_winding_consistent)
        agregar(
            'Orientación de caras',
            'ok' if orientada else 'fail',
            'Todas las caras apuntan de forma coherente.' if orientada
            else 'Hay caras con orientación inconsistente.',
        )

        # 3. Volumen válido
        volumen = bool(m.is_volume)
        agregar(
            'Volumen válido',
            'ok' if volumen else 'fail',
            'Es un sólido real con volumen positivo.' if volumen
            else 'No es un sólido válido para imprimir.',
        )

        # 4. Una sola pieza
        cuerpos = int(m.body_count)
        agregar(
            'Una sola pieza',
            'ok' if cuerpos == 1 else 'warn',
            'La férula es una pieza única.' if cuerpos == 1
            else f'La malla tiene {cuerpos} partes separadas.',
        )

        # 5. Caras degeneradas
        degeneradas = int((~m.nondegenerate_faces()).sum())
        agregar(
            'Triángulos degenerados',
            'ok' if degeneradas == 0 else 'warn',
            'No hay triángulos sin área.' if degeneradas == 0
            else f'Hay {degeneradas} triángulos sin área.',
        )

        # 6. Cabe en la cama de impresión (se permite girar la pieza)
        extensiones = sorted(float(x) for x in m.extents)
        cama = sorted(self.CAMA_MM)
        cabe = all(e <= c for e, c in zip(extensiones, cama))
        agregar(
            'Cabe en la cama de impresión',
            'ok' if cabe else 'warn',
            f'Cabe en {self.CAMA_MM[0]}×{self.CAMA_MM[1]}×{self.CAMA_MM[2]} mm.' if cabe
            else f'Supera la cama de {self.CAMA_MM[0]}×{self.CAMA_MM[1]}×{self.CAMA_MM[2]} mm.',
        )

        # 7. Unidades razonables
        mayor = extensiones[-1]
        unidades_ok = 50 <= mayor <= 800
        agregar(
            'Unidades',
            'ok' if unidades_ok else 'warn',
            'Las medidas son coherentes con milímetros.' if unidades_ok
            else f'La medida mayor es {mayor:.1f}: revisa si el modelo está en milímetros.',
        )

        # 8. Peso del archivo
        triangulos = int(len(m.faces))
        agregar(
            'Cantidad de triángulos',
            'ok' if triangulos <= self.MAX_TRIANGULOS else 'warn',
            f'{triangulos:,} triángulos.' if triangulos <= self.MAX_TRIANGULOS
            else f'{triangulos:,} triángulos: puede ser muy pesado para el slicer.',
        )

        return {
            'aprobado': not any(c['estado'] == 'fail' for c in checks),
            'checks': checks,
            'dimensiones_mm': [round(x, 1) for x in extensiones],
            'triangulos': triangulos,
        }