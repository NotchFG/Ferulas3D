"""Vistas de la API: endpoints REST, autenticación y pipeline de la férula.

Todo lo que antes estaba repartido en services.py / excepciones.py y ahora vive
aquí, igual que en clase: un solo archivo de vistas por app.

  - PacienteViewSet / EscaneoViewSet → CRUD y acciones (procesar, volumen,
    ventilacion, validar, modelo, descargar).
  - CatalogoAPIView / HistorialAPIView → consultas de solo lectura.
  - Registro/Login/Logout/Perfil → autenticación con Token de DRF.
"""

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.files.base import ContentFile
from django.db.models import Q
from django.http import FileResponse, Http404, HttpResponse
from rest_framework import generics, mixins, permissions, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView, exception_handler

from .models import Escaneo, Paciente
from .procesamiento import GeneradorVolumen, ProcesadorMalla
from .serializers import (
    EscaneoCreateSerializer,
    EscaneoSerializer,
    LoginSerializer,
    PacienteSerializer,
    ProcesarSerializer,
    RegistroSerializer,
    UsuarioSerializer,
    VentilacionSerializer,
    VolumenSerializer,
    serializar_patrones,
)
from .validacion import ValidadorFerula
from .ventilacion import CATALOGO, AplicadorVentilacion

Usuario = get_user_model()

TIPOS_MIME = {
    'obj': 'model/obj',
    'stl': 'model/stl',
    'ply': 'application/octet-stream',
}

FORMATOS_EXPORTABLES = ('stl', '3mf')


# ---------------------------------------------------------------------------
# Formato único de error: {"detail": "...", "errores": {...}}
# ---------------------------------------------------------------------------


def manejador_excepciones(exc, context):
    """Traduce cualquier error de la API a {'detail', 'errores'}."""
    if isinstance(exc, DjangoValidationError):
        detalle = exc.messages if hasattr(exc, 'messages') else [str(exc)]
        return Response(
            {'detail': detalle[0], 'errores': {'__all__': detalle}},
            status=status.HTTP_400_BAD_REQUEST,
        )

    respuesta = exception_handler(exc, context)
    if respuesta is None:
        return None

    datos = respuesta.data
    if isinstance(datos, dict) and 'detail' in datos and len(datos) == 1:
        return respuesta

    if isinstance(datos, dict):
        detalle = datos.get('detail')
        if detalle is None:
            primero = datos.get('non_field_errors') or next(iter(datos.values()))
            detalle = primero[0] if isinstance(primero, list) else str(primero)
        respuesta.data = {'detail': detalle, 'errores': datos}
    elif isinstance(datos, list):
        respuesta.data = {
            'detail': datos[0] if datos else 'Error.',
            'errores': {'__all__': datos},
        }
    return respuesta


# ---------------------------------------------------------------------------
# Pacientes
# ---------------------------------------------------------------------------


class PacienteViewSet(viewsets.ModelViewSet):
    """CRUD de pacientes, siempre acotado al operador autenticado."""

    serializer_class = PacienteSerializer

    def get_queryset(self):
        consulta = (
            Paciente.objects.filter(operador=self.request.user)
            .prefetch_related('escaneos')
        )
        busqueda = self.request.query_params.get('q', '').strip()
        zona = self.request.query_params.get('zona', '').strip()
        orden = self.request.query_params.get('orden', 'nombre')

        if busqueda:
            consulta = consulta.filter(
                Q(nombres__icontains=busqueda)
                | Q(apellidos__icontains=busqueda)
                | Q(dni__icontains=busqueda)
            )
        if zona:
            consulta = consulta.filter(escaneos__zona=zona).distinct()

        if orden == 'recientes':
            consulta = consulta.order_by('-creado')
        elif orden == 'antiguos':
            consulta = consulta.order_by('creado')
        else:
            consulta = consulta.order_by('apellidos', 'nombres')
        return consulta

    def perform_create(self, serializer):
        serializer.save(operador=self.request.user)

    @action(detail=True, methods=['get', 'post'], url_path='escaneos')
    def escaneos(self, request, pk=None):
        """GET: escaneos del paciente. POST: sube uno nuevo."""
        paciente = self.get_object()

        if request.method == 'POST':
            serializer = EscaneoCreateSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            escaneo = serializer.save(paciente=paciente)
            return Response(
                EscaneoSerializer(escaneo).data, status=status.HTTP_201_CREATED
            )

        queryset = paciente.escaneos.all()
        pagina = self.paginate_queryset(queryset)
        if pagina is not None:
            return self.get_paginated_response(
                EscaneoSerializer(pagina, many=True).data
            )
        return Response(EscaneoSerializer(queryset, many=True).data)


# ---------------------------------------------------------------------------
# Escaneos y pipeline de la férula
# ---------------------------------------------------------------------------


def _borrar(*campos):
    for campo in campos:
        campo.delete(save=False)


def procesar_escaneo(escaneo, inicio_corte, fin_corte):
    """Limpia, recorta y suaviza la malla original."""
    try:
        procesador = ProcesadorMalla(escaneo.archivo.path, inicio_corte, fin_corte)
        reporte = procesador.ejecutar()
    except Exception as error:  # noqa: BLE001 - se traduce a error de validación
        raise ValidationError(f'No se pudo procesar el escaneo: {error}') from error

    _borrar(escaneo.archivo_limpio)
    escaneo.archivo_limpio.save(
        f'limpio_{escaneo.pk}.stl',
        ContentFile(procesador.exportar_stl()),
        save=False,
    )

    # Lo que dependía de la versión anterior ya no sirve.
    _borrar(escaneo.archivo_volumen, escaneo.archivo_ventilado)

    escaneo.reporte = reporte
    escaneo.save()
    return reporte


def generar_volumen(escaneo, grosor):
    """Convierte la cáscara limpia en un sólido cerrado con grosor."""
    if not escaneo.archivo_limpio:
        raise ValidationError('Primero procesa el escaneo.')

    try:
        generador = GeneradorVolumen(escaneo.archivo_limpio.path, grosor)
        reporte = generador.generar()
    except Exception as error:  # noqa: BLE001
        raise ValidationError(f'No se pudo generar el volumen: {error}') from error

    _borrar(escaneo.archivo_volumen)
    escaneo.archivo_volumen.save(
        f'volumen_{escaneo.pk}.stl',
        ContentFile(generador.exportar_stl()),
        save=False,
    )
    _borrar(escaneo.archivo_ventilado)

    base = {
        clave: valor
        for clave, valor in escaneo.reporte.items()
        if clave not in ('ventilacion', 'validacion')
    }
    escaneo.reporte = {**base, 'volumen': reporte}
    escaneo.save()
    return reporte


def aplicar_ventilacion(escaneo, patron, tamano=None, espaciado=None):
    """Perfora el sólido con el patrón elegido y lo valida."""
    if not escaneo.archivo_volumen:
        raise ValidationError('Primero genera el volumen (grosor).')

    clase = CATALOGO.get(patron)
    if clase is None:
        raise ValidationError('Patrón de ventilación no válido.')

    tamano = clase.tamano_defecto if tamano is None else float(tamano)
    espaciado = clase.espaciado_defecto if espaciado is None else float(espaciado)

    try:
        aplicador = AplicadorVentilacion(
            escaneo.archivo_volumen.path, patron, tamano, espaciado
        )
        reporte = aplicador.aplicar()
    except Exception as error:  # noqa: BLE001
        raise ValidationError(f'No se pudo aplicar la ventilación: {error}') from error

    _borrar(escaneo.archivo_ventilado)
    escaneo.archivo_ventilado.save(
        f'ventilado_{escaneo.pk}.stl',
        ContentFile(aplicador.exportar_stl()),
        save=False,
    )

    validacion = ValidadorFerula(escaneo.archivo_ventilado.path).validar()
    escaneo.reporte = {
        **escaneo.reporte,
        'ventilacion': reporte,
        'validacion': validacion,
    }
    escaneo.save()
    return {'ventilacion': reporte, 'validacion': validacion}


def validar_escaneo(escaneo):
    """Ejecuta los 8 chequeos de impresibilidad sobre la pieza ventilada."""
    if not escaneo.archivo_ventilado:
        raise ValidationError('Esta férula aún no está lista para validar.')
    return ValidadorFerula(escaneo.archivo_ventilado.path).validar()


def exportar_ferula(escaneo, formato):
    """Devuelve (bytes, nombre_archivo, validacion) listos para descargar."""
    from django.utils.text import slugify

    if formato not in FORMATOS_EXPORTABLES:
        raise ValidationError('Formato no soportado. Usa stl o 3mf.')
    if not escaneo.archivo_ventilado:
        raise ValidationError('Esta férula aún no está lista para exportar.')

    validador = ValidadorFerula(escaneo.archivo_ventilado.path)
    resultado = validador.validar()
    if not resultado['aprobado']:
        raise ValidationError(
            'La validación falló: la pieza no es apta para imprimir.'
        )

    try:
        datos = validador.malla.export(file_type=formato)
    except Exception as error:  # noqa: BLE001
        raise ValidationError(
            f'No se pudo exportar a {formato.upper()}: {error}'
        ) from error

    nombre = slugify(
        f'ferula P{escaneo.paciente.pk} {escaneo.zona} {escaneo.creado:%Y%m%d}'
    ).replace('-', '_')
    return datos, f'{nombre}.{formato}', resultado


class EscaneoViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    """Escaneos y etapas del pipeline (procesar, volumen, ventilar, descargar)."""

    serializer_class = EscaneoSerializer

    def get_queryset(self):
        consulta = Escaneo.objects.filter(
            paciente__operador=self.request.user
        ).select_related('paciente')
        paciente = self.request.query_params.get('paciente')
        zona = self.request.query_params.get('zona')
        etapa = self.request.query_params.get('etapa')
        if paciente:
            consulta = consulta.filter(paciente_id=paciente)
        if zona:
            consulta = consulta.filter(zona=zona)
        if etapa == 'ventilado':
            consulta = consulta.exclude(archivo_ventilado='')
        elif etapa == 'con_grosor':
            consulta = consulta.exclude(archivo_volumen='')
        elif etapa == 'procesado':
            consulta = consulta.exclude(archivo_limpio='')
        return consulta

    def perform_destroy(self, instance):
        instance.archivo.delete(save=False)
        instance.archivo_limpio.delete(save=False)
        instance.archivo_volumen.delete(save=False)
        instance.archivo_ventilado.delete(save=False)
        instance.delete()

    def _respuesta_escaneo(self, escaneo, extra=None, codigo=status.HTTP_200_OK):
        datos = EscaneoSerializer(escaneo).data
        if extra:
            datos.update(extra)
        return Response(datos, status=codigo)

    @action(detail=True, methods=['post'])
    def procesar(self, request, pk=None):
        escaneo = self.get_object()
        serializer = ProcesarSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reporte = procesar_escaneo(escaneo, **serializer.validated_data)
        return self._respuesta_escaneo(escaneo, {'resultado': reporte})

    @action(detail=True, methods=['post'])
    def volumen(self, request, pk=None):
        escaneo = self.get_object()
        serializer = VolumenSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reporte = generar_volumen(escaneo, **serializer.validated_data)
        return self._respuesta_escaneo(escaneo, {'resultado': reporte})

    @action(detail=True, methods=['post'])
    def ventilacion(self, request, pk=None):
        escaneo = self.get_object()
        serializer = VentilacionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        resultado = aplicar_ventilacion(escaneo, **serializer.validated_data)
        return self._respuesta_escaneo(escaneo, {'resultado': resultado})

    @action(detail=True, methods=['get'])
    def validar(self, request, pk=None):
        escaneo = self.get_object()
        return Response(validar_escaneo(escaneo))

    @action(detail=True, methods=['get'])
    def modelo(self, request, pk=None):
        """Entrega el archivo 3D de la versión pedida (acceso autenticado)."""
        escaneo = self.get_object()
        version = request.query_params.get('version', 'original')

        opciones = {
            'limpio': (escaneo.archivo_limpio, 'stl'),
            'volumen': (escaneo.archivo_volumen, 'stl'),
            'ventilado': (escaneo.archivo_ventilado, 'stl'),
        }
        if version in opciones:
            campo, formato = opciones[version]
            if not campo:
                raise Http404('Esa versión del escaneo no existe todavía.')
        elif version == 'original':
            campo, formato = escaneo.archivo, escaneo.formato.lower()
        else:
            raise Http404('Versión no reconocida.')

        try:
            archivo = campo.open('rb')
        except FileNotFoundError as error:
            raise Http404('El archivo no está disponible en el servidor.') from error

        respuesta = FileResponse(
            archivo, content_type=TIPOS_MIME.get(formato, 'application/octet-stream')
        )
        respuesta['Content-Disposition'] = f'inline; filename="{campo.name.split("/")[-1]}"'
        return respuesta

    @action(detail=True, methods=['get'], url_path='descargar/(?P<formato>[a-z0-9]+)')
    def descargar(self, request, pk=None, formato=None):
        escaneo = self.get_object()
        datos, nombre, _ = exportar_ferula(escaneo, formato)
        tipos = {'stl': 'model/stl', '3mf': 'model/3mf'}
        respuesta = HttpResponse(datos, content_type=tipos[formato])
        respuesta['Content-Disposition'] = f'attachment; filename="{nombre}"'
        return respuesta


# ---------------------------------------------------------------------------
# Catálogos e historial
# ---------------------------------------------------------------------------


class CatalogoAPIView(APIView):
    """GET /api/catalogos/ — zonas anatómicas y patrones de ventilación."""

    def get(self, request):
        return Response(
            {
                'zonas': [
                    {'valor': valor, 'etiqueta': etiqueta}
                    for valor, etiqueta in Escaneo.Zona.choices
                ],
                'patrones': serializar_patrones(),
                'grosor': {'min': 3.0, 'max': 4.5, 'defecto': 3.5},
            }
        )


class HistorialAPIView(APIView):
    """GET /api/historial/ — férulas terminadas (con ventilación aplicada)."""

    def get(self, request):
        escaneos = (
            Escaneo.objects.filter(paciente__operador=request.user)
            .exclude(archivo_ventilado='')
            .select_related('paciente')
            .order_by('-creado')
        )
        return Response(EscaneoSerializer(escaneos, many=True).data)


# ---------------------------------------------------------------------------
# Autenticación con Token y perfil del operador
# ---------------------------------------------------------------------------


def _respuesta_con_token(usuario, status_code=status.HTTP_200_OK):
    token, _ = Token.objects.get_or_create(user=usuario)
    return Response(
        {'token': token.key, 'usuario': UsuarioSerializer(usuario).data},
        status=status_code,
    )


class RegistroAPIView(APIView):
    """POST /api/auth/registro/ — crea un operador y devuelve su token."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RegistroSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        usuario = serializer.save()
        return _respuesta_con_token(usuario, status.HTTP_201_CREATED)


class LoginAPIView(APIView):
    """POST /api/auth/login/ — usuario o correo + contraseña."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return _respuesta_con_token(serializer.validated_data['usuario'])


class LogoutAPIView(APIView):
    """POST /api/auth/logout/ — elimina el token del operador."""

    def post(self, request):
        Token.objects.filter(user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class PerfilAPIView(generics.RetrieveUpdateAPIView):
    """GET/PATCH /api/auth/perfil/ — datos del operador autenticado."""

    serializer_class = UsuarioSerializer

    def get_object(self):
        return self.request.user
