# FlowSpace

**FlowSpace** is an intelligent productivity and document-management workspace designed to bring tasks, projects, important documents, deadlines, and productivity insights together in one place.

The project is being developed as a full-stack SaaS application with a React frontend, Django REST Framework backend, PostgreSQL database, and background email-reminder processing.

> **Project status:** Active development. Authentication, task management, project management, document management, OCR-assisted document date extraction, scheduled email reminders, and the interactive Calendar module are implemented and tested locally. Focus sessions, goals, analytics, cloud storage, and production deployment hardening remain on the roadmap.

---

## Table of contents

- [What FlowSpace aims to do](#what-flowspace-aims-to-do)
- [Implemented features](#implemented-features)
- [Planned features](#planned-features)
- [Technology stack](#technology-stack)
- [Project architecture](#project-architecture)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Run FlowSpace](#run-flowspace)
- [Useful Docker commands](#useful-docker-commands)
- [Application URLs](#application-urls)
- [API overview](#api-overview)
- [Data model overview](#data-model-overview)
- [Email reminder system](#email-reminder-system)
- [Testing](#testing)
- [Development workflow](#development-workflow)
- [Security notes](#security-notes)
- [Project progress](#project-progress)

---

## What FlowSpace aims to do

FlowSpace is intended to be more than a basic to-do list. The goal is to provide one workspace where users can:

- Organize everyday tasks and larger projects.
- Track deadlines and project progress.
- Store important documents and monitor their expiry dates.
- Receive timely reminders for tasks and document renewals.
- Use OCR-assisted document processing to reduce manual data entry.
- Understand their productivity through useful summaries and analytics.

## Implemented features

The following features are implemented in the current development version and have been tested locally.

### Authentication and account

- User registration and login.
- Authenticated profile retrieval.
- Logout.
- JWT access-token authentication.
- Refresh-token handling through an HttpOnly cookie.
- CSRF-protected authentication requests.
- Session restoration after a browser reload.

### Task management

- Create, list, update, and delete tasks.
- Task title and description.
- Task status: `pending`, `in_progress`, and `completed`.
- Task priority: `low`, `medium`, and `high`.
- Optional due date.
- User-specific task access.
- React dashboard integration with the Task API.
- Task changes persist in PostgreSQL and remain available after a page refresh.

### Project management

- Create, list, view, update, and delete projects.
- Project name, description, category, and optional due date.
- Project categories: `work`, `personal`, `growth`, and `other`.
- Assign tasks to projects.
- View project tasks and completion statistics.
- Automatically calculated project progress based on completed tasks.
- User-specific project access.
- React Projects interface connected to the backend.

### Document management

- Upload PDF, JPG, JPEG, and PNG documents.
- Maximum upload size of 10 MB.
- Create, list, retrieve, update, and delete documents.
- Document title, description, category, issue date, and expiry date.
- User-specific document ownership and access control.
- Authenticated document downloads.
- Automatic uploaded-file cleanup when documents are replaced or deleted.
- Search documents by title, filename, and description.
- Filter documents by category.
- Display expiry status: valid, expiring soon, expired, or no expiry date.
- React Documents interface connected to the backend API.
- Automated API tests for document ownership and related functionality.

### OCR-based document intelligence

- Extract text from PDF, JPG, JPEG, and PNG documents.
- Direct text extraction from digital PDFs using PyMuPDF.
- OCR processing for scanned PDFs and images using Tesseract.
- Image preprocessing using OpenCV.
- English and Hindi OCR language support.
- Process a maximum of five PDF pages per OCR request.
- Identify labelled issue dates and expiry dates.
- Support common numeric date formats and two-digit years.
- Display extracted dates as editable suggestions in the React interface.
- Require explicit user confirmation before saving extracted dates.
- Preserve original uploaded documents during OCR processing.
- Authenticated OCR API with user-specific document access.
- Automated tests for date extraction and OCR API permissions.

### Email reminders

- Scheduled reminders for task deadlines and document expiry dates.
- Reminder types include 30 days before, 14 days before, daily reminders during the final seven days, one hour before, and overdue notifications.
- Daily reminders are scheduled for 9:00 AM in the `Asia/Kolkata` timezone.
- Completed tasks stop receiving future pending reminders.
- Changing a task deadline or document expiry date replaces stale pending reminders.
- Deleting a task or document removes its related reminder records through database relationships.
- Reminder records track pending, sent, and failed states, attempts, scheduled times, and delivery timestamps.
- Deduplication keys prevent repeated scheduling of the same reminder.
- Failed email attempts use a retry schedule, with a maximum of three attempts.
- Celery Beat schedules reminder synchronization every five minutes and due-reminder dispatch every minute.
- Redis is used as the Celery message broker.
- Mailpit is used for local email capture and testing; the development configuration does not send reminder emails to real inboxes.

### Calendar

- Monthly calendar view with a six-week grid, previous/next month navigation, and a **Today** shortcut.
- Displays dated tasks, project deadlines, and document expiry dates by combining the existing authenticated Task, Project, and Document APIs.
- Uses separate visual event types and filters for **All events**, **Tasks**, **Projects**, and **Documents**.
- Shows monthly event counts by type and a daily agenda for the selected date.
- Includes dates from adjacent months; selecting one automatically navigates to that date's month.
- Opens a read-only event details dialog from the daily agenda, with relevant task, project, or document metadata and description.
- Supports closing the event details dialog with its close controls, by clicking the backdrop, or with the Escape key.
- Parses date-only API fields as local calendar dates to avoid UTC-related day shifts.
- Uses the existing data models and APIs; the Calendar does not create a separate event table or duplicate task, project, or document records.

### Development environment

- Docker Compose services for the React frontend, Django backend, PostgreSQL, Redis, Celery Worker, Celery Beat, and Mailpit.
- PostgreSQL and Redis health checks.
- Persistent Docker volumes for PostgreSQL, Redis, and frontend dependencies.
- Environment-variable based configuration.
- `.env.example` template for local setup.

## Planned features

These modules are part of the FlowSpace roadmap and are not yet complete:

- **Focus sessions:** Track focused work sessions and breaks.
- **Goals:** Set and monitor personal or professional goals.
- **Analytics:** Provide meaningful productivity summaries and trends.
- **Cloud file storage:** Evaluate Cloudflare R2 or another object-storage service for production.
- **Production email delivery:** Replace local Mailpit capture with a verified transactional email provider and production-ready delivery configuration.

## Technology stack

| Area | Technology |
|---|---|
| Frontend | React 19, Vite 8, Tailwind CSS 4 |
| UI icons | Lucide React |
| Backend | Python 3.13, Django 6, Django REST Framework |
| Authentication | djangorestframework-simplejwt |
| Document processing | PyMuPDF, Tesseract OCR, OpenCV |
| Database | PostgreSQL 17 |
| Database driver | psycopg |
| Background tasks | Celery |
| Message broker | Redis 7 |
| Local email testing | Mailpit |
| Cross-origin requests | django-cors-headers |
| Containers | Docker and Docker Compose |
| API testing | Postman |
| Version control | Git and GitHub |

## Project architecture

```text
FlowSpace/
├── .env
├── .env.example
├── .gitignore
├── LICENSE
├── README.md
├── docker-compose.yml
│
├── backend/
│   ├── Dockerfile
│   ├── manage.py
│   ├── requirements.txt
│   │
│   ├── accounts/
│   │   ├── migrations/
│   │   ├── __init__.py
│   │   ├── admin.py
│   │   ├── apps.py
│   │   ├── serializers.py
│   │   ├── tests.py
│   │   ├── urls.py
│   │   └── views.py
│   │
│   ├── config/
│   │   ├── __init__.py
│   │   ├── asgi.py
│   │   ├── celery.py
│   │   ├── settings.py
│   │   ├── urls.py
│   │   └── wsgi.py
│   │
│   ├── core/
│   │   ├── migrations/
│   │   │   ├── 0001_initial.py
│   │   │   ├── 0002_project_task_project_and_more.py
│   │   │   └── __init__.py
│   │   ├── __init__.py
│   │   ├── admin.py
│   │   ├── apps.py
│   │   ├── models.py
│   │   ├── serializers.py
│   │   ├── tasks.py
│   │   ├── tests.py
│   │   ├── urls.py
│   │   └── views.py
│   │
│   ├── documents/
│   │   ├── migrations/
│   │   │   ├── 0001_initial.py
│   │   │   └── __init__.py
│   │   ├── __pycache__/
│   │   ├── __init__.py
│   │   ├── admin.py
│   │   ├── apps.py
│   │   ├── metadata.py
│   │   ├── models.py
│   │   ├── ocr.py
│   │   ├── serializers.py
│   │   ├── tests.py
│   │   ├── urls.py
│   │   └── views.py
│   │
│   ├── notifications/
│   │   ├── migrations/
│   │   │   ├── 0001_initial.py
│   │   │   └── __init__.py
│   │   ├── __pycache__/
│   │   ├── __init__.py
│   │   ├── admin.py
│   │   ├── apps.py
│   │   ├── models.py
│   │   ├── scheduler.py
│   │   ├── tasks.py
│   │   ├── tests.py
│   │   └── views.py
│   │
│   └── media/
│       └── documents/
│           └── user_1/
│               └── 5282df7abad948209a743198bbd3f8ca.pdf
│
└── frontend/
    ├── .dockerignore
    ├── .gitignore
    ├── Dockerfile.dev
    ├── README-FLOWSPACE-DASHBOARD.md
    ├── README.md
    ├── components.json
    ├── package.json
    ├── package-lock.json
    ├── vite.config.js
    ├── index.html
    │
    ├── public/
    │   ├── apple-icon.png
    │   ├── icon-dark-32x32.png
    │   ├── icon-light-32x32.png
    │   ├── icon.svg
    │   ├── placeholder-logo.png
    │   ├── placeholder-logo.svg
    │   ├── placeholder-user.jpg
    │   ├── placeholder.jpg
    │   └── placeholder.svg
    │
    ├── src/
    │   ├── App.jsx
    │   ├── main.jsx
    │   ├── dashboard.css
    │   ├── index.css
    │   ├── projects.css
    │   │
    │   ├── components/
    │   │   ├── AuthPage.jsx
    │   │   ├── auth.css
    │   │   ├── CalendarPage.jsx
    │   │   ├── CalendarPage.css
    │   │   ├── DocumentsPage.jsx
    │   │   ├── DocumentsPage.css
    │   │   └── ui/
    │   │       └── button.jsx
    │   │
    │   └── lib/
    │       ├── api.js
    │       └── utils.js
    │
    └── dist/
        ├── index.html
        ├── assets/
        │   ├── index-BX6Q-3me.css
        │   └── index-CM_wghNI.js
        └── public assets copied at build time
```

The structure above highlights the main application files; additional source files, tests, and migrations exist inside these directories.

### High-level request and background-task flow

```text
React frontend (Vite)
        |
        | HTTP requests / JSON
        v
Django REST Framework (/api/v1/)
        |
        | Django ORM
        v
PostgreSQL

Django periodic scheduler configuration
        |
        v
Celery Beat ---> Redis ---> Celery Worker ---> Django email backend ---> Mailpit
```

The backend scopes tasks, projects, documents, and reminder records to their owning authenticated user. Project progress is calculated from assigned tasks. The Calendar frontend combines the current user's task, project, and document API responses into a unified date-based view without introducing a duplicate calendar-event model. Celery Beat places periodic jobs on Redis, and the Celery Worker processes reminder synchronization and due email reminders.

## Getting started

### Prerequisites

Install the following tools before starting development:

- Git
- Docker Desktop with Docker Compose
- A code editor such as Visual Studio Code
- Postman (recommended for API testing)

For running the frontend outside Docker, use Node.js `22.12.0` or newer.

### 1. Clone the repository

```bash
git clone https://github.com/msaini45954-png/FlowSpace.git
cd FlowSpace
```

### 2. Create your local environment file

Copy `.env.example` to `.env` in the project root.

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux:**

```bash
cp .env.example .env
```

Open `.env` and replace the placeholder values with your own local credentials and generated secret keys. See [Environment variables](#environment-variables).

### 3. Build the containers

Run this command from the directory containing `docker-compose.yml`:

```bash
docker compose build
```

### 4. Start the application

```bash
docker compose up -d
```

The backend container runs Django migrations during startup. PostgreSQL and Redis must pass their health checks before the backend and Celery services start. Mailpit is started before the backend and worker so local SMTP delivery has a destination.

### 5. Check container status

```bash
docker compose ps
```

The database and Redis should show as `healthy`. The frontend, backend, Celery Worker, Celery Beat, and Mailpit should show as running (`Up`).

### 6. Check the backend health endpoint

Open the following URL in a browser or send a GET request from Postman:

```text
http://localhost:8000/api/v1/health/
```

A successful response looks like:

```json
{
  "status": "ok",
  "services": {
    "backend": "running",
    "database": "connected"
  }
}
```

## Environment variables

The project reads local secrets from the root `.env` file. The `.env.example` file documents the required variable names and contains placeholders only.

| Variable | Purpose |
|---|---|
| `POSTGRES_DB` | PostgreSQL database name |
| `POSTGRES_USER` | PostgreSQL database user |
| `POSTGRES_PASSWORD` | Password for the PostgreSQL user |
| `DJANGO_SECRET_KEY` | Django application secret key |
| `JWT_SIGNING_KEY` | Signing key used by JWT authentication |

Docker Compose supplies the development container settings for the database host, Redis broker, and Mailpit SMTP host. The local email configuration uses Mailpit and `notifications@flowspace.local` as the sender. No real email provider credentials are needed for local reminder testing.

Generate strong, unique values for the secrets. Do not reuse your email, GitHub, Windows, or other account passwords.

**Never commit `.env` or real secret values to GitHub.** Only commit `.env.example` with placeholder values.

> If an existing PostgreSQL Docker volume is being reused, changing `POSTGRES_PASSWORD` in `.env` does not automatically change the password already stored inside that initialized database. Keep the matching database credentials or perform a deliberate database password change.

## Run FlowSpace

### Start

```bash
docker compose up -d
```

### Stop without deleting data

```bash
docker compose stop
```

### View logs

```bash
docker compose logs -f
```

View logs for an individual service:

```bash
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f celery-worker
docker compose logs -f celery-beat
docker compose logs -f redis
docker compose logs -f mailpit
docker compose logs -f db
```

### Rebuild after dependency or Dockerfile changes

```bash
docker compose build
docker compose up -d
```

### Run Django management commands

```bash
docker compose exec backend python manage.py check
docker compose exec backend python manage.py makemigrations
docker compose exec backend python manage.py migrate
```

Avoid `docker compose down -v` unless you intentionally want to remove the Compose volumes. Removing the PostgreSQL volume can permanently remove the local database data.

## Application URLs

| Service | Local URL |
|---|---|
| React frontend | <http://localhost:5173> |
| Django backend | <http://localhost:8000> |
| API base URL | <http://localhost:8000/api/v1/> |
| Backend health check | <http://localhost:8000/api/v1/health/> |
| Mailpit inbox UI | <http://localhost:8025> |

Mailpit's web interface is bound to the local machine at `127.0.0.1:8025`. The backend and Celery Worker send SMTP mail to `mailpit:1025` over the Docker network. Redis is available to the Compose services at `redis:6379` and is not published as a host port in the current Compose configuration.

## API overview

All API routes are prefixed with `/api/v1/`. Authenticated endpoints require a valid access token unless otherwise noted.

### Authentication

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/auth/csrf/` | Initialize CSRF protection |
| POST | `/auth/register/` | Register an account |
| POST | `/auth/login/` | Log in |
| POST | `/auth/refresh/` | Refresh the access token using the refresh cookie |
| POST | `/auth/logout/` | Log out and clear the refresh session |
| GET | `/auth/me/` | Retrieve the authenticated user's profile |

### Tasks

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/tasks/` | List the current user's tasks |
| POST | `/tasks/` | Create a task |
| GET | `/tasks/{id}/` | Retrieve a task |
| PATCH | `/tasks/{id}/` | Update a task |
| DELETE | `/tasks/{id}/` | Delete a task |

### Projects

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/projects/` | List the current user's projects |
| POST | `/projects/` | Create a project |
| GET | `/projects/{id}/` | Retrieve project details and progress |
| PATCH | `/projects/{id}/` | Update a project |
| DELETE | `/projects/{id}/` | Delete a project |

### Documents

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/documents/` | List current user's documents |
| POST | `/documents/` | Upload a document |
| GET | `/documents/{id}/` | Retrieve document details |
| PATCH | `/documents/{id}/` | Update document metadata or replace file |
| DELETE | `/documents/{id}/` | Delete document and uploaded file |
| GET | `/documents/{id}/download/` | Download document securely |
| POST | `/documents/{id}/ocr/` | Extract document text and suggest issue/expiry dates |

A task can optionally reference a project using its `project` ID. The API exposes the project name as `project_name`. Project deletion leaves its tasks in place and unassigned because the task-to-project relationship uses `SET_NULL`.

### Postman notes

- For protected endpoints, choose **Authorization → Bearer Token** and paste the current access token.
- Access tokens are short-lived. Use `/auth/refresh/` to obtain a fresh one when needed.
- For CSRF-protected POST, PATCH, and DELETE requests, send the `X-CSRFToken` header using the current `csrftoken` cookie value. Keep the refresh cookie available for the refresh endpoint.
- Never share access tokens, refresh cookies, passwords, or secret keys in screenshots or messages.

## Data model overview

### Project

A project belongs to one user and stores its name, description, category, optional due date, and timestamps. Its task count, completed-task count, and progress percentage are calculated from assigned tasks.

### Task

A task belongs to one user and stores its title, description, status, priority, optional due date, and timestamps. A task may optionally belong to a project.

### Document

A document belongs to one user and stores its title, description, category, uploaded file, original filename, optional issue date, optional expiry date, and timestamps. Uploaded files are stored locally during development and are accessible through authenticated download endpoints.

### Calendar events

The Calendar is a frontend aggregation of existing records rather than a separate database model. Task events use `Task.due_date`, project events use `Project.due_date`, and document events use `Document.expiry_date`. Event details are read from the corresponding API objects.

### ReminderLog

A reminder log belongs to a user and is associated with exactly one task or one document. It stores the reminder type, target deadline/expiry boundary, scheduled time, unique deduplication key, delivery status, attempt count, sent timestamp, and last error. Deleting the associated task or document cascades to its reminder records.

## Email reminder system

### Reminder schedule

For tasks, reminders are generated relative to the task's due date. For documents, the expiry boundary is midnight at the start of the day after the displayed expiry date, because a document remains valid throughout its expiry date.

| Reminder | Task | Document |
|---|---|---|
| 30 days before | At the corresponding deadline offset | 9:00 AM, 30 days before expiry date |
| 14 days before | At the corresponding deadline offset | 9:00 AM, 14 days before expiry date |
| Daily | 9:00 AM on each of the final seven days before the deadline | 9:00 AM on each of the final seven days before expiry |
| One hour before | One hour before the task deadline | 11:00 PM on the expiry date |
| Overdue | When the task deadline has passed | Midnight after the expiry date |

Daily reminder scheduling uses `Asia/Kolkata`. Reminder synchronization runs every five minutes, and due reminders are dispatched every minute. The dispatcher processes reminders in batches and validates the current task/document deadline before sending.

Completed tasks no longer receive pending reminders. Changing a deadline or expiry date removes stale pending reminders and creates a schedule for the new target. Sent reminder history is retained when a schedule is updated. A retry is scheduled after a delivery failure; the retry delay increases from five to ten minutes, and a reminder is marked failed after the third unsuccessful attempt.

### Local email testing with Mailpit

Mailpit captures outgoing development emails so they can be inspected without sending them to actual email inboxes.

1. Start the Compose services with `docker compose up -d`.
2. Open the Mailpit inbox at <http://localhost:8025>.
3. Trigger or wait for a due reminder and inspect the captured message.

The backend and Celery Worker use `mailpit:1025` as their SMTP destination inside the Docker network. The Mailpit SMTP port is not published to the host in the current Compose file. Do not add production email credentials to the local `.env` for this workflow.

**Delivery limitation:** The current database-backed send flow reduces concurrent duplicate processing, but SMTP delivery and the database transaction cannot provide a strict exactly-once guarantee. A process failure after the SMTP server accepts a message but before the database transaction commits can result in a duplicate on retry. A transactional outbox and provider-side idempotency should be considered before production email delivery.

## Testing

Run the notification tests:

```bash
docker compose exec backend python manage.py test notifications
```

Run the complete backend test suite:

```bash
docker compose exec backend python manage.py test
```

Run Django's system checks:

```bash
docker compose exec backend python manage.py check
```

Build the frontend for production:

```bash
docker compose exec frontend npm run build
```

The latest locally reported backend test run completed with **31 tests passing**. Re-run the commands above after pulling changes or modifying the code; test counts may change as new tests are added.

## Development workflow

When adding or updating a feature:

1. Make the code change locally.
2. Run Django checks and migrations when backend models change.
3. Run the relevant backend tests and the full backend test suite.
4. Run the frontend production build when frontend files change.
5. Test API behaviour in Postman.
6. Test the full user flow in the browser, including refresh/persistence where relevant.
7. Review `git status` and ensure `.env` and other secrets are not staged.
8. Commit the changes with a clear message and push to GitHub.
9. Update this README's implemented-features section and roadmap when a module changes status.

## Security notes

- Keep `.env` local and excluded from Git.
- Use unique, strong Django and JWT signing keys.
- Do not expose JWT access tokens or refresh cookies.
- Keep user-owned data scoped to the authenticated user in backend querysets.
- The current Docker Compose setup uses Django's development server and is intended for local development, not production deployment. Production deployment requires a production-grade server, secure environment configuration, HTTPS, a reviewed deployment setup, durable background-task operations, and a production email provider.
- Mailpit is a local testing service and is not a production email delivery provider.

## Project progress

This README is the central project overview and development log. Update it as FlowSpace evolves so that the repository always explains what is implemented, what is being tested, and what is still planned.

**Last documentation update:** 27 December 2026
