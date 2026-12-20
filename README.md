# LiveQueue — Live Queue & Appointment Management System

LiveQueue is a full-stack queue and appointment management web application for clinics, university administrative offices, banks, and service centres.

##Live Website : https://livequeue-1.ai.studio

## Stack

- **Frontend (`/frontend`)**: React.js (JSX), CSS3 / Tailwind CSS, React Router, Fetch API
- **Backend (`/backend`)**: Python, Django 5, Django REST Framework, `django-cors-headers`
- **Database**: SQLite (`backend/db.sqlite3`)
- **Authentication**: Django REST Framework Token Authentication (stored in SQLite `authtoken_token`, delivered as both JSON token for API clients and `HttpOnly` cookie for browser refresh persistence) with Django PBKDF2 password hashing

## Running Locally (Separate Frontend & Backend)

### 1. Backend (Django)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_services
python manage.py runserver 127.0.0.1:8000
```

### 2. Frontend (React)
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. API calls to `/api/*` proxy to Django at `http://127.0.0.1:8000`.

### First-Time Administrator Setup
No hardcoded passwords or default admin credentials are stored in code. On a fresh database, visit `/login` and click **Claim initial administrator account** to create the first Administrator securely. Once claimed, that setup endpoint locks itself permanently.

## Running Backend Tests
```bash
backend/.venv/bin/python backend/manage.py test queue_management
```

## Key API Endpoints
- Auth: `POST /api/auth/register/`, `POST /api/auth/login/`, `POST /api/auth/logout/`, `GET/PATCH /api/auth/profile/`, `GET /api/auth/setup-status/`, `POST /api/auth/setup-admin/`
- Admin users: `GET/POST /api/auth/users/`, `GET/PATCH/DELETE /api/auth/users/{id}/`
- Services: `GET/POST /api/services/`, `GET/PUT/DELETE /api/services/{id}/`, `GET /api/services/{id}/slots/?date=YYYY-MM-DD`
- Appointments: `GET/POST /api/appointments/`, `GET /api/appointments/{id}/`, `POST /api/appointments/{id}/cancel/`, `POST /api/appointments/{id}/check-in/`
- Queues & Tokens: `GET /api/queues/`, `GET /api/queues/{id}/status/`, `POST /api/queues/{id}/generate-token/`, `POST /api/queues/{id}/call-next/`, `POST /api/queues/{id}/pause/`, `POST /api/queues/{id}/resume/`, `GET /api/queues/history/`, `GET /api/tokens/mine/`, `GET /api/tokens/{id}/`, `POST /api/tokens/{id}/call|start|skip|complete|requeue|cancel/`
- Notifications: `GET /api/notifications/`, `POST /api/notifications/{id}/read/`, `POST /api/notifications/read-all/`
- Analytics: `GET /api/analytics/`

## Notes on Notifications
In-app notifications are persisted in SQLite and polled automatically. Optional browser notifications are supported with user permission. SMS and WhatsApp integrations are intentionally not included because no external messaging provider is configured.
