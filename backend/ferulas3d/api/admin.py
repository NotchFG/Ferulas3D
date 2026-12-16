"""Registro de los modelos en el admin de Django."""

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import Escaneo, Paciente, Usuario


@admin.register(Usuario)
class UsuarioAdmin(UserAdmin):
    list_display = ('username', 'email', 'rol', 'is_staff')
    list_filter = ('rol', 'is_staff', 'is_superuser', 'is_active')
    fieldsets = UserAdmin.fieldsets + (('Perfil', {'fields': ('rol',)}),)
    add_fieldsets = UserAdmin.add_fieldsets + (('Perfil', {'fields': ('email', 'rol')}),)


@admin.register(Paciente)
class PacienteAdmin(admin.ModelAdmin):
    list_display = ('apellidos', 'nombres', 'dni', 'operador', 'creado')
    list_filter = ('operador',)
    search_fields = ('nombres', 'apellidos', 'dni')


@admin.register(Escaneo)
class EscaneoAdmin(admin.ModelAdmin):
    list_display = ('id', 'paciente', 'zona', 'creado')
    list_filter = ('zona',)
    search_fields = ('paciente__nombres', 'paciente__apellidos', 'paciente__dni')
