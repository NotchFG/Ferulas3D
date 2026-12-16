"""Serializadores: traducción entre modelos de Django y JSON de la API.

Un serializer hace tres cosas a la vez:
  1. Convierte modelo → JSON (lectura) y JSON → modelo (escritura).
  2. Valida los datos de entrada (validate_<campo> / validate).
  3. Define qué campos se exponen (evita filtrar contraseñas, etc.).

En este archivo viven: autenticación (Usuario, Registro, Login) y dominio
(Paciente, Escaneo + los serializers de parámetros del pipeline 3D).
"""

import os

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import Escaneo, Paciente
from .ventilacion import CATALOGO, listar_patrones

Usuario = get_user_model()

EXTENSIONES_PERMITIDAS = ('.obj', '.stl', '.ply')


# ---------------------------------------------------------------------------
# Autenticación y perfil del operador
# ---------------------------------------------------------------------------


class UsuarioSerializer(serializers.ModelSerializer):
    """Representación pública del operador autenticado."""

    rol_display = serializers.CharField(source='get_rol_display', read_only=True)
    nombre_completo = serializers.SerializerMethodField()

    class Meta:
        model = Usuario
        fields = (
            'id', 'username', 'email', 'first_name', 'last_name',
            'rol', 'rol_display', 'nombre_completo', 'date_joined',
        )
        read_only_fields = ('id', 'username', 'rol', 'date_joined')

    def get_nombre_completo(self, obj):
        nombre = f'{obj.first_name} {obj.last_name}'.strip()
        return nombre or obj.username


class RegistroSerializer(serializers.ModelSerializer):
    """Alta de un nuevo operador clínico."""

    password = serializers.CharField(write_only=True, style={'input_type': 'password'})
    password_confirmacion = serializers.CharField(
        write_only=True, style={'input_type': 'password'}
    )

    class Meta:
        model = Usuario
        fields = (
            'username', 'email', 'first_name', 'last_name',
            'password', 'password_confirmacion',
        )

    def validate_email(self, value):
        if Usuario.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('Ya existe una cuenta con este correo.')
        return value.lower()

    def validate(self, attrs):
        if attrs['password'] != attrs.pop('password_confirmacion'):
            raise serializers.ValidationError(
                {'password_confirmacion': 'Las contraseñas no coinciden.'}
            )
        validate_password(attrs['password'])
        return attrs

    def create(self, validated_data):
        password = validated_data.pop('password')
        usuario = Usuario(**validated_data)
        usuario.set_password(password)
        usuario.save()
        return usuario


class LoginSerializer(serializers.Serializer):
    """Permite iniciar sesión con usuario o correo."""

    username = serializers.CharField()
    password = serializers.CharField(write_only=True, style={'input_type': 'password'})

    def validate(self, attrs):
        usuario = Usuario.objects.filter(username__iexact=attrs['username']).first()
        if usuario is None:
            usuario = Usuario.objects.filter(email__iexact=attrs['username']).first()
        if usuario is None or not usuario.check_password(attrs['password']):
            raise serializers.ValidationError(
                'Usuario o contraseña incorrectos.'
            )
        if not usuario.is_active:
            raise serializers.ValidationError('Esta cuenta está desactivada.')
        attrs['usuario'] = usuario
        return attrs


# ---------------------------------------------------------------------------
# Dominio: pacientes y escaneos
# ---------------------------------------------------------------------------


class PacienteSerializer(serializers.ModelSerializer):
    nombre_completo = serializers.SerializerMethodField()
    total_escaneos = serializers.IntegerField(source='escaneos.count', read_only=True)

    class Meta:
        model = Paciente
        fields = (
            'id', 'nombres', 'apellidos', 'dni', 'fecha_nacimiento',
            'creado', 'nombre_completo', 'total_escaneos',
        )
        read_only_fields = ('id', 'creado')

    def get_nombre_completo(self, obj):
        return f'{obj.apellidos}, {obj.nombres}'

    def validate_dni(self, value):
        if not (value.isdigit() and len(value) == 8):
            raise serializers.ValidationError('El DNI debe tener 8 dígitos.')
        return value

    def validate(self, attrs):
        operador = self.context['request'].user
        dni = attrs.get('dni', getattr(self.instance, 'dni', None))
        consulta = Paciente.objects.filter(operador=operador, dni=dni)
        if self.instance is not None:
            consulta = consulta.exclude(pk=self.instance.pk)
        if consulta.exists():
            raise serializers.ValidationError(
                {'dni': 'Ya tienes un paciente registrado con este DNI.'}
            )
        return attrs


class EscaneoSerializer(serializers.ModelSerializer):
    """Lectura de un escaneo con su estado dentro del pipeline."""

    zona_display = serializers.CharField(source='get_zona_display', read_only=True)
    formato = serializers.CharField(read_only=True)
    paciente_nombre = serializers.CharField(source='paciente.__str__', read_only=True)
    etapa = serializers.SerializerMethodField()
    tiene_limpio = serializers.SerializerMethodField()
    tiene_volumen = serializers.SerializerMethodField()
    tiene_ventilado = serializers.SerializerMethodField()
    archivo_nombre = serializers.SerializerMethodField()

    class Meta:
        model = Escaneo
        fields = (
            'id', 'paciente', 'paciente_nombre', 'zona', 'zona_display',
            'formato', 'archivo_nombre', 'reporte', 'creado',
            'etapa', 'tiene_limpio', 'tiene_volumen', 'tiene_ventilado',
        )
        read_only_fields = fields

    def get_etapa(self, obj):
        if obj.archivo_ventilado:
            return 'ventilado'
        if obj.archivo_volumen:
            return 'con_grosor'
        if obj.archivo_limpio:
            return 'procesado'
        return 'subido'

    def get_tiene_limpio(self, obj):
        return bool(obj.archivo_limpio)

    def get_tiene_volumen(self, obj):
        return bool(obj.archivo_volumen)

    def get_tiene_ventilado(self, obj):
        return bool(obj.archivo_ventilado)

    def get_archivo_nombre(self, obj):
        return os.path.basename(obj.archivo.name) if obj.archivo else None


class EscaneoCreateSerializer(serializers.ModelSerializer):
    """Subida de un escaneo nuevo (.obj / .stl / .ply)."""

    class Meta:
        model = Escaneo
        fields = ('zona', 'archivo')

    def validate_archivo(self, archivo):
        extension = os.path.splitext(archivo.name)[1].lower()
        if extension not in EXTENSIONES_PERMITIDAS:
            raise serializers.ValidationError(
                'Formato no permitido. Usa archivos .obj, .stl o .ply'
            )
        limite = getattr(settings, 'MAX_UPLOAD_SIZE', 200 * 1024 * 1024)
        if archivo.size > limite:
            raise serializers.ValidationError(
                f'El archivo supera el límite de {limite // (1024 * 1024)} MB.'
            )
        return archivo


class ProcesarSerializer(serializers.Serializer):
    inicio_corte = serializers.IntegerField(min_value=0, max_value=90, default=0)
    fin_corte = serializers.IntegerField(min_value=10, max_value=100, default=100)

    def validate(self, attrs):
        if attrs['inicio_corte'] >= attrs['fin_corte']:
            raise serializers.ValidationError(
                'El inicio del corte debe ser menor que el fin del corte.'
            )
        return attrs


class VolumenSerializer(serializers.Serializer):
    grosor = serializers.FloatField(min_value=3.0, max_value=4.5, default=3.5)


class VentilacionSerializer(serializers.Serializer):
    patron = serializers.ChoiceField(choices=list(CATALOGO.keys()))
    tamano = serializers.FloatField(required=False, allow_null=True, min_value=4, max_value=25)
    espaciado = serializers.FloatField(required=False, allow_null=True, min_value=3, max_value=15)

    def validate(self, attrs):
        if attrs['patron'] == 'solida':
            attrs['tamano'] = None
            attrs['espaciado'] = None
        return attrs


class PatronVentilacionSerializer(serializers.Serializer):
    clave = serializers.CharField()
    nombre = serializers.CharField()
    descripcion = serializers.CharField()
    tamano = serializers.FloatField()
    espaciado = serializers.FloatField()


def serializar_patrones():
    return listar_patrones()
