"""Modelos del sistema: operador clínico, pacientes y escaneos 3D."""

import os

from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.core.exceptions import ValidationError
from django.db import models


class Usuario(AbstractUser):
    """Operador clínico o administrador que usa la aplicación."""

    class Rol(models.TextChoices):
        OPERADOR = 'operador', 'Operador clínico'
        ADMIN = 'admin', 'Administrador'

    email = models.EmailField('correo electrónico', unique=True)
    rol = models.CharField(max_length=10, choices=Rol.choices, default=Rol.OPERADOR)

    def __str__(self):
        return f'{self.username} ({self.get_rol_display()})'


class Paciente(models.Model):
    # CASCADE: al borrar el operador se borran sus pacientes; cada paciente
    # solo es visible para su operador (filtro en PacienteViewSet.get_queryset).
    operador = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='pacientes'
    )
    nombres = models.CharField(max_length=100)
    apellidos = models.CharField(max_length=100)
    dni = models.CharField('DNI', max_length=8)
    fecha_nacimiento = models.DateField(null=True, blank=True)
    creado = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['apellidos', 'nombres']
        # Un mismo operador no puede registrar dos pacientes con el mismo DNI.
        unique_together = ('operador', 'dni')

    def __str__(self):
        return f'{self.apellidos}, {self.nombres}'


def validar_formato_3d(archivo):
    # Validador de Django que se ejecuta en models y serializers:
    # solo se admiten los tres formatos que trimesh puede cargar.
    extension = os.path.splitext(archivo.name)[1].lower()
    if extension not in ('.obj', '.stl', '.ply'):
        raise ValidationError('Formato no permitido. Usa archivos .obj, .stl o .ply')


class Escaneo(models.Model):
    """Un escaneo 3D subido y las 3 versiones derivadas del pipeline.

    archivo          → original subido por el usuario
    archivo_limpio   → etapa "procesado"  (limpio + cortado + suavizado)
    archivo_volumen  → etapa "con grosor" (sólido cerrado)
    archivo_ventilado→ etapa "ventilado"  (con orificios, listo a validar)
    reporte (JSON)   → reportes de cada etapa (stats de malla, volumen, ...)
    """

    class Zona(models.TextChoices):
        ANTEBRAZO = 'antebrazo', 'Antebrazo'
        MUNECA = 'muneca', 'Muñeca'
        BRAZO = 'brazo', 'Brazo'
        MANO = 'mano', 'Mano'
        PIERNA = 'pierna', 'Pierna'
        TOBILLO = 'tobillo', 'Tobillo'

    paciente = models.ForeignKey(Paciente, on_delete=models.CASCADE, related_name='escaneos')
    zona = models.CharField(max_length=20, choices=Zona.choices, default=Zona.ANTEBRAZO)
    archivo = models.FileField(upload_to='escaneos/%Y/%m/', validators=[validar_formato_3d])
    archivo_limpio = models.FileField(upload_to='procesados/%Y/%m/', blank=True)
    archivo_volumen = models.FileField(upload_to='volumenes/%Y/%m/', blank=True)
    archivo_ventilado = models.FileField(upload_to='ventilados/%Y/%m/', blank=True)
    reporte = models.JSONField(default=dict, blank=True)
    creado = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-creado']

    @property
    def formato(self):
        return os.path.splitext(self.archivo.name)[1].lower().replace('.', '').upper()

    def __str__(self):
        return f'Escaneo de {self.get_zona_display()} - {self.paciente}'
