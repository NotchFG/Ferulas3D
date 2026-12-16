# Ferulas 3D Studio

Aplicación web para la gestión de pacientes y escaneos 3D, con flujo de carga y laboratorio de corte para férulas.

## Funcionalidades

- Gestión de pacientes
- Carga de escaneos 3D
- Visualización y laboratorio de corte
- Autenticación de usuarios

## Stack

- **Frontend:** Angular + TypeScript
- **Backend:** Django + Django REST Framework
- **Base de datos (desarrollo):** SQLite

## Estructura

```text
backend/    API Django y procesamiento
frontend/   Aplicación Angular
```

## Requisitos

- Python 3.10+
- Node.js 18+ y npm

## Ejecución local

### Backend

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

### Frontend

```bash
cd frontend
npm install
npm start
```

- App: http://127.0.0.1:4200
- API: http://127.0.0.1:8000

## Crear usuario administrador

```bash
cd backend/ferulas3d
python manage.py createsuperuser
```
