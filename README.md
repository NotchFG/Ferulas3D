Set-Content -Path 'C:\Users\Taitu\Desktop\Ferulas3Dv2\.gitignore' -Encoding UTF8 -Value @"
# OS / editors
.DS_Store
Thumbs.db
.vscode/
.idea/

# Logs
*.log
ngserve.err.log
ngserve.out.log

# Python
__pycache__/
*.py[cod]
*.pyo
*.pyd
*.sqlite3
db.sqlite3
.env
.env.*
venv/
env/
backend/env/
media/
staticfiles/

# Node / Angular
node_modules/
dist/
.tmp/
.angular/
coverage/

# Local
*.local
"@
@'
# Ferulas 3D Studio

Aplicación web para gestionar pacientes y escaneos 3D, con flujo de carga y laboratorio de corte para férulas.

## Stack

- **Frontend:** Angular (standalone), TypeScript
- **Backend:** Django + Django REST Framework
- **DB (dev):** SQLite

## Estructura

```text
backend/    API Django y procesamiento
frontend/   Aplicación Angular
```

## Desarrollo local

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

Frontend: http://127.0.0.1:4200

## Notas

- No subas `db.sqlite3`, `media/`, `env/` ni `.env` al repositorio.
- Este repo contiene el código fuente del proyecto (sin datos de prueba locales).
