"""Rutas del proyecto: monta la app `api` completa bajo /api/."""

from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('api.urls')),
]
