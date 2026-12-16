"""Rutas de la app `api`.

El proyecto monta este módulo completo bajo `/api/` (ver `ferulas3d/urls.py`),
así que aquí las rutas van sin ese prefijo:

  - DefaultRouter + ViewSet → CRUD de pacientes y escaneos + acciones @action.
  - path() a mano          → autenticación, catálogos e historial.
"""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register('pacientes', views.PacienteViewSet, basename='paciente')
router.register('escaneos', views.EscaneoViewSet, basename='escaneo')

urlpatterns = [
    # Autenticación (Token)
    path('auth/registro/', views.RegistroAPIView.as_view(), name='api_registro'),
    path('auth/login/', views.LoginAPIView.as_view(), name='api_login'),
    path('auth/logout/', views.LogoutAPIView.as_view(), name='api_logout'),
    path('auth/perfil/', views.PerfilAPIView.as_view(), name='api_perfil'),
    # Catálogos y consultas
    path('catalogos/', views.CatalogoAPIView.as_view(), name='api_catalogos'),
    path('historial/', views.HistorialAPIView.as_view(), name='api_historial'),
    # Pacientes y escaneos (ViewSets)
    path('', include(router.urls)),
]
