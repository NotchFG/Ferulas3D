# Ferulas 3D Studio

Aplicación web para gestionar pacientes y escaneos 3D, con flujo de carga y laboratorio de corte para férulas.

## Stack

- **Frontend:** Angular (standalone) + TypeScript
- **Backend:** Django + Django REST Framework
- **Base de datos (desarrollo):** SQLite

## Funcionalidades

- Gestión de pacientes
- Carga de escaneos 3D
- Visualización/laboratorio de corte de escaneos
- Autenticación por usuario

## Estructura del proyecto

```text
backend/    API Django y procesamiento
frontend/   Aplicación Angular
```

## Requisitos

- Python 3.10+ (recomendado)
- Node.js 18+ y npm

## Ejecución local

### 1) Backend (Django)

```bash
cd backend
python -m venv env
# Windows
env\Scripts\activate
pip install -r requirements.txt
cd ferulas3d
python manage.py migrate
python manage.py runserver 127.0.0.1:8000
```

### 2) Frontend (Angular)

```bash
cd frontend
npm install
npm start
```

Aplicación: http://127.0.0.1:4200  
API: http://127.0.0.1:8000

## Usuario de desarrollo

Si usas una base local existente, el proyecto puede tener un usuario de desarrollo configurado (ej. `user`).  
Para un entorno limpio, crea tu propio superusuario:

```bash
cd backend/ferulas3d
python manage.py createsuperuser
```

## Notas importantes

- No se versionan datos locales ni archivos sensibles/generados: `db.sqlite3`, `media/`, `env/`, `node_modules/`, `.angular/`, `.env`.
- Antes de subir cambios, verifica que no existan archivos de prueba o datos personales en `backend/ferulas3d/media/`.
