# LiveQueue — Live Queue & Appointment Management System

**Skip the waiting. Track your turn. Manage queues smarter.**

LiveQueue is a full-stack web application that digitizes queue management and appointment scheduling for clinics, university offices, banks, and service centres.

Visitors can book appointments, generate walk-in tokens, and track their queue status, while administrators and staff can manage services, appointments, and live queues through dedicated dashboards.

## 🌐 Live Website

**[Open LiveQueue](https://livequeue-1.ai.studio)**

## ✨ Key Features

### 👤 Visitor Features
- Register and securely log in.
- Browse available services.
- Book appointments based on available slots.
- Generate walk-in queue tokens.
- Track queue position and estimated waiting time.
- Check in for appointments.
- View token history and notifications.
- Cancel eligible appointments and tokens.

### 🛠️ Staff & Administrator Features
- Manage users and service configurations.
- View and manage appointments.
- Generate and manage queue tokens.
- Call the next visitor.
- Start, skip, complete, cancel, or requeue tokens.
- Pause and resume queues.
- Monitor queue activity and service analytics.

### 🔔 Notifications
- Persistent in-app notifications.
- Automatic notification polling.
- Optional browser notifications with user permission.

## 🧰 Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js (JSX), CSS3, Tailwind CSS |
| Routing | React Router |
| API Communication | Fetch API |
| Backend | Python, Django 5 |
| REST API | Django REST Framework |
| CORS | django-cors-headers |
| Database | SQLite |
| Authentication | DRF Token Authentication |
| Security | HttpOnly cookies, PBKDF2 password hashing |

## 📁 Project Structure

```text
LiveQueue/
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── ...
│
├── backend/
│   ├── manage.py
│   ├── db.sqlite3
│   ├── requirements.txt
│   └── ...
│
└── README.md
```

## ⚙️ Run Locally

The frontend and backend run as separate development servers.

### 1. Clone the repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd LiveQueue
```

### 2. Start the Django Backend

```bash
cd backend

python -m venv .venv
```

Activate the virtual environment:

**Windows (Git Bash):**
```bash
source .venv/Scripts/activate
```

**Linux / macOS:**
```bash
source .venv/bin/activate
```

Install dependencies and initialize the database:

```bash
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_services
python manage.py runserver 127.0.0.1:8000
```

Backend: `http://127.0.0.1:8000`

### 3. Start the React Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend: `http://localhost:5173`

The frontend communicates with the Django backend through the configured `/api/*` development proxy.

## 🔐 Initial Administrator Setup

LiveQueue does not use hardcoded administrator passwords or default admin credentials.

On a fresh database:

1. Open the application.
2. Navigate to `/login`.
3. Select **Claim initial administrator account**.
4. Complete the administrator setup.

Once the initial administrator account is claimed, the setup endpoint permanently locks itself.

## 🔗 API Overview

| Module | Main Endpoints |
|---|---|
| Authentication | `/api/auth/` |
| User Management | `/api/auth/users/` |
| Services | `/api/services/` |
| Appointments | `/api/appointments/` |
| Queues | `/api/queues/` |
| Tokens | `/api/tokens/` |
| Notifications | `/api/notifications/` |
| Analytics | `/api/analytics/` |

The REST API supports user authentication, appointment operations, token lifecycle management, queue controls, notifications, and analytics.

## 🧪 Running Backend Tests

From the project root, activate the backend virtual environment and run:

```bash
python backend/manage.py test queue_management
```

## 🔒 Authentication & Security

- Django REST Framework Token Authentication.
- Token persistence using SQLite.
- HttpOnly cookies for browser authentication persistence.
- PBKDF2 password hashing through Django.
- Protected administrator setup.
- Role-based access to management operations.

## 📌 Implementation Notes

- SQLite is used as the current database.
- In-app notifications are stored persistently and retrieved through automatic polling.
- Browser notifications require user permission.
- SMS and WhatsApp notifications are not currently integrated.
- The application uses separate frontend and backend development servers.

## 🚀 Future Enhancements

- WebSocket-based real-time queue updates.
- SMS and WhatsApp notification integration.
- Advanced reporting and analytics.
- Multi-branch and multi-counter support.
- Additional database and deployment options.

---

**LiveQueue** — Making queues smarter, appointments simpler, and waiting more transparent.
