# FlowSpace

**FlowSpace** is an intelligent productivity and document-management workspace designed to bring tasks, projects, important documents, deadlines, focus sessions, goals, and productivity insights together in one place.

The project is being developed as a full-stack SaaS application with a React frontend, Django REST Framework backend, PostgreSQL database, and background email-reminder processing.

> **Project status:** Active development. Authentication, account settings, task management, project management, document management, OCR-assisted document date extraction, scheduled email reminders, Calendar, Focus Sessions, Goals, Analytics, and Notification Center are implemented and tested locally. Production deployment hardening remains on the roadmap.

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
- Plan focused work sessions and breaks, then review session history.
- Set measurable personal and professional goals.
- Track milestones and goal progress.
- Understand productivity through meaningful summaries, trends, and analytics.

## Implemented features

The following features are implemented in the current development version and have been tested locally.

### Authentication and account

- User registration and login.
- Authenticated profile retrieval and logout.
- JWT access-token authentication.
- Refresh-token handling through an HttpOnly cookie.
- CSRF-protected authentication requests.
- Session restoration after a browser reload.
- Refresh-token rotation with blacklist support.
- Invalid or blacklisted refresh tokens return an authentication error instead of an unhandled server error.
- Update account full name and email address.
- Change password after verifying the current password.
- Validate new passwords using Django's password validators.
- Synchronize the account username when the email address changes.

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

### Email reminders

- Scheduled reminders for task deadlines and document expiry dates.
- Reminder types include 30 days before, 14 days before, daily reminders during the final seven days, one hour before, and overdue notifications.
- Daily reminders are scheduled for 9:00 AM in the `Asia/Kolkata` timezone.
- Completed tasks stop receiving future pending reminders.
- Changing a task deadline or document expiry date replaces stale pending reminders.
- Deleting a task or document removes its related reminder records through database relationships.
- Reminder records track pending, sent, failed, and skipped states, attempts, scheduled times, and delivery timestamps.
- Deduplication keys prevent repeated scheduling of the same reminder.
- Failed email attempts use a retry schedule, with a maximum of three attempts.
- Celery Beat schedules reminder synchronization every five minutes and due-reminder dispatch every minute.
- Redis is used as the Celery message broker.
- Mailpit is used for local email capture and testing; the development configuration does not send reminder emails to real inboxes.

### Calendar

- Monthly calendar view with a six-week grid, previous/next month navigation, and a **Today** shortcut.
- Displays dated tasks, project deadlines, and document expiry dates by combining the existing authenticated Task, Project, and Document APIs.
- Separate visual event types and filters for **All events**, **Tasks**, **Projects**, and **Documents**.
- Monthly event counts by type and a daily agenda for the selected date.
- Dates from adjacent months are selectable and navigate to their corresponding month.
- Read-only event details dialog with relevant task, project, or document metadata and description.
- Dialog can be closed with its close control, by clicking the backdrop, or with the Escape key.
- Date-only API fields are parsed as local calendar dates to avoid UTC-related day shifts.
- Uses existing data models and APIs; the Calendar does not create a separate event table or duplicate records.

### Focus sessions and Pomodoro timer

- Focus, Short Break, and Long Break session types with default durations of 25, 5, and 15 minutes.
- Configurable session duration.
- Start, pause, resume, complete, and cancel actions.
- Optional link between a focus session and one of the current user's tasks.
- Session state and elapsed time are persisted in PostgreSQL.
- An active or paused session is restored after a page reload.
- Session history with filters for all sessions, focus sessions, and breaks.
- Daily focus statistics: completed focus time, completed focus sessions today, and total recorded sessions.
- Break sessions are recorded in history but are not included in daily focus-time statistics.
- One active or paused session per user is enforced by a database constraint.
- Authenticated API endpoints restrict each user to their own sessions and tasks.
- Browser notification permission can be enabled from the Focus page.
- Sound alerts and browser notifications are triggered when a session finishes; background-tab behaviour has been tested locally.
- Automatic Focus-to-Break cycling is not implemented yet; users select and start each session type manually.
- Browser-closed push delivery is not implemented yet; it is planned as a separate Web Push enhancement.

### Goals and Milestones

- Create, view, update, and delete personal or professional goals.
- Goal categories: `career`, `learning`, `personal`, `health`, `financial`, and `other`.
- Define a measurable target using target value, current value, and unit.
- Optional target date and goal description.
- Automatically calculated progress percentage based on current value and target value.
- Goal status is automatically managed as `not_started`, `in_progress`, or `completed`.
- Goal status changes automatically when progress reaches or falls below the target.
- Progress percentage is capped at 100%.
- Create, view, update, complete, and delete milestones within a goal.
- Milestone completion is tracked independently from numerical goal progress.
- Search goals and filter by category and status.
- Goal data and milestone records persist in PostgreSQL.
- Authenticated API endpoints restrict users to their own goals and milestones.
- React Goals interface connected to the backend API.

### Analytics and Productivity Insights

- Read-only analytics dashboard powered by existing FlowSpace database records.
- Task statistics including total, completed, pending, and in-progress tasks.
- Task completion rate calculated from actual task records.
- Project-wise task counts and automatically calculated progress percentages.
- Average project progress across the user's projects.
- Focus analytics including total completed focus time and completed sessions.
- Daily focus time and completed focus sessions.
- Goal statistics including total, not-started, active, and completed goals.
- Average goal progress calculated from current and target values.
- Daily productivity activity including tasks created, focus minutes, completed focus sessions, and goals completed.
- Date-range filters for the last 7, 30, and 90 days.
- Daily activity table and focus-time trend chart.
- Authenticated API restricts analytics data to the current user.
- React Analytics dashboard with responsive layouts and manual data refresh.
- No separate analytics database tables; calculations use existing application data.

**Analytics date-range behaviour:** The selected date range controls the daily activity and trend data. Account-wide task, project, focus, and goal summaries are calculated from the existing account records, while today's focus statistics remain specific to the current day.

### Notification Center

- Automatically create in-app notifications from due task and document reminders.
- Separate notification types for task reminders, document reminders, and system notifications.
- Display notification title, message, and creation date.
- Track read and unread notification states.
- Display the current unread notification count.
- Mark individual notifications as read or unread.
- Mark all notifications as read.
- Delete individual notifications.
- Prevent duplicate in-app notifications for the same reminder using a one-to-one relationship.
- Preserve in-app notifications even when email delivery fails.
- User-specific notification access through authenticated API endpoints.
- Notification dropdown integrated into the React application.
- Loading, error, and empty states.
- Responsive notification interface for desktop, tablet, and mobile layouts.

### Settings

- Update account profile information, including full name and email address.
- Change account password with current-password verification.
- Validate new passwords using Django password validators.
- Configure in-app notification preferences.
- Enable or disable task email reminders independently.
- Enable or disable document expiry email reminders independently.
- Load and update preferences through authenticated API endpoints.
- Save notification preference changes immediately.
- Preserve existing reminder schedules when notification preferences change.
- Mark disabled email reminders as `skipped` rather than `sent`.
- Apply preferences independently to in-app notifications and email delivery.
- React Settings interface with profile, security, and notification sections.
- Responsive layouts for desktop, tablet, and mobile screens.

### Development environment

- Docker Compose services for the React frontend, Django backend, PostgreSQL, Redis, Celery Worker, Celery Beat, and Mailpit.
- PostgreSQL and Redis health checks.
- Persistent Docker volumes for PostgreSQL, Redis, and frontend dependencies.
- Environment-variable based configuration.
- `.env.example` template for local setup.

## Planned features

These modules and improvements are part of the FlowSpace roadmap and are not yet complete:

- **Automatic Pomodoro cycle:** Optionally move between Focus, Short Break, and Long Break sessions automatically.
- **Web Push notifications:** Deliver session-finished notifications when the browser is closed or the app is not open, using a Service Worker and Web Push setup.
- **Cloud file storage:** Evaluate Cloudflare R2 or another object-storage service for production.
- **Production email delivery:** Replace local Mailpit capture with a verified transactional email provider and production-ready delivery configuration.
- **Production deployment hardening:** Secure hosting, monitoring, backups, and deployment automation.

## Technology stack

| Area | Technology |
|---|---|
| Frontend | React 19, Vite 8, Tailwind CSS 4 |
| UI icons | Lucide React |
| Browser alerts | Notification API and Web Audio API |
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
│
├── backend/
│   ├── accounts/
│   │   ├── migrations/
│   │   ├── models.py
│   │   ├── views.py
│   │   ├── serializers.py
│   │   ├── urls.py
│   │   └── tests.py
│   │
│   ├── config/
│   │   ├── settings.py
│   │   ├── urls.py
│   │   ├── celery.py
│   │   ├── asgi.py
│   │   └── wsgi.py
│   │
│   ├── core/
│   │   ├── migrations/
│   │   ├── models.py
│   │   ├── views.py
│   │   ├── serializers.py
│   │   ├── tasks.py
│   │   ├── urls.py
│   │   └── tests.py
│   │
│   ├── documents/
│   │   ├── migrations/
│   │   ├── models.py
│   │   ├── views.py
│   │   ├── serializers.py
│   │   ├── ocr.py
│   │   ├── metadata.py
│   │   └── urls.py
│   │
│   ├── focus/
│   │   ├── migrations/
│   │   ├── __init__.py
│   │   ├── admin.py
│   │   ├── apps.py
│   │   ├── models.py
│   │   ├── serializers.py
│   │   ├── views.py
│   │   ├── urls.py
│   │   └── tests.py
│   │
│   ├── goals/
│   │   ├── migrations/
│   │   │   └── 0001_initial.py
│   │   ├── __init__.py
│   │   ├── admin.py
│   │   ├── apps.py
│   │   ├── models.py
│   │   ├── serializers.py
│   │   ├── views.py
│   │   ├── urls.py
│   │   └── tests.py
│   │
│   ├── analytics/
│   │   ├── migrations/
│   │   ├── __init__.py
│   │   ├── admin.py
│   │   ├── apps.py
│   │   ├── models.py
│   │   ├── serializers.py
│   │   ├── views.py
│   │   ├── urls.py
│   │   └── tests.py
│   │
│   ├── notifications/
│   │   ├── migrations/
│   │   ├── models.py
│   │   ├── views.py
│   │   ├── scheduler.py
│   │   └── tasks.py
│   │
│   ├── media/
│   │   └── documents/
│   │
│   ├── manage.py
│   ├── requirements.txt
│   └── Dockerfile
│
├── frontend/
│   ├── public/
│   │
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   ├── AuthPage.jsx
│   │   │   ├── CalendarPage.jsx
│   │   │   ├── CalendarPage.css
│   │   │   ├── DocumentsPage.jsx
│   │   │   ├── DocumentsPage.css
│   │   │   ├── FocusPage.jsx
│   │   │   ├── FocusPage.css
│   │   │   ├── GoalsPage.jsx
│   │   │   ├── GoalsPage.css
│   │   │   ├── AnalyticsPage.jsx
│   │   │   ├── AnalyticsPage.css
│   │   │   ├── SettingsPage.jsx
│   │   │   └── SettingsPage.css
│   │   │
│   │   ├── lib/
│   │   │   ├── api.js
│   │   │   └── utils.js
│   │   │
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   ├── index.css
│   │   └── dashboard.css
│   │
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   └── Dockerfile.dev
│
├── .env.example
├── .gitignore
├── docker-compose.yml
├── README.md
└── LICENSE
```

The tree highlights the main application directories and important source files. Each Django app also contains supporting files, migrations, and other modules required by the application.

The frontend is organized into reusable components, page-specific stylesheets, and shared API utilities.

The `backend/media/documents/` directory is used for locally uploaded documents during development. Uploaded documents and other local-only files are excluded from version control.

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

The backend scopes tasks, projects, documents, focus sessions, goals, and reminder records to their owning authenticated user.

Project progress is calculated from assigned tasks. Goal progress is calculated from its current value and target value, while milestone completion is tracked independently.

Analytics reads the user's existing task, project, focus session, and goal data. It calculates productivity summaries and daily activity without creating duplicate analytics records.

The Calendar frontend combines the current user's task, project, and document API responses into a unified date-based view without introducing a duplicate calendar-event model.

Celery Beat places periodic jobs on Redis, and the Celery Worker processes reminder synchronization and due email reminders.

Focus session state and elapsed time are stored in PostgreSQL; browser notifications and sound are handled by the frontend while it is running.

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
| PATCH | `/auth/me/` | Update the authenticated user's profile |

### Settings

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/change-password/` | Change the current user's password |
| GET | `/auth/preferences/` | Retrieve notification preferences |
| PATCH | `/auth/preferences/` | Update notification preferences |

Notification preference fields:

- `in_app_notifications_enabled`
- `task_email_reminders_enabled`
- `document_email_reminders_enabled`

All Settings endpoints require authentication.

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

### Focus sessions

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/focus/sessions/` | List the current user's sessions |
| POST | `/focus/sessions/` | Start a focus or break session |
| GET | `/focus/sessions/{id}/` | Retrieve session details |
| POST | `/focus/sessions/{id}/pause/` | Pause a running session |
| POST | `/focus/sessions/{id}/resume/` | Resume a paused session |
| POST | `/focus/sessions/{id}/complete/` | Complete an active session |
| POST | `/focus/sessions/{id}/cancel/` | Cancel an active session |

A focus session can optionally reference a task using its `task` ID. The API exposes the task title as `task_title`. Users can only link their own tasks and access their own session records. Session status and elapsed time are controlled by the backend lifecycle actions, not by direct client-side updates.

### Goals

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/goals/` | List the current user's goals |
| POST | `/goals/` | Create a goal |
| GET | `/goals/{id}/` | Retrieve goal details and milestones |
| PATCH | `/goals/{id}/` | Update goal details or progress |
| DELETE | `/goals/{id}/` | Delete a goal |
| GET | `/goals/{id}/milestones/` | List goal milestones |
| POST | `/goals/{id}/milestones/` | Create a milestone |
| GET | `/goals/{id}/milestones/{milestone_id}/` | Retrieve a milestone |
| PATCH | `/goals/{id}/milestones/{milestone_id}/` | Update a milestone |
| DELETE | `/goals/{id}/milestones/{milestone_id}/` | Delete a milestone |

### Analytics

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/analytics/` | Retrieve the current user's productivity analytics |

**Supported query parameters:**

| Parameter | Supported values | Default |
|---|---|---|
| `period_days` | `7`, `30`, `90` | `7` |

Example requests:

```text
/api/v1/analytics/
/api/v1/analytics/?period_days=7
/api/v1/analytics/?period_days=30
/api/v1/analytics/?period_days=90
```

The Analytics API provides task, project, focus session, and goal statistics along with daily productivity activity for the selected period.

The date-range parameter controls daily activity data. Account-wide task, project, and goal summaries are calculated using the current user's existing records. Focus summaries also include all-time and today's completed focus session statistics.

Analytics endpoints only return data belonging to the authenticated user.

### Notifications

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/notifications/` | List the current user's notifications |
| GET | `/notifications/?is_read=true` | List read notifications |
| GET | `/notifications/?is_read=false` | List unread notifications |
| GET | `/notifications/unread-count/` | Retrieve unread notification count |
| POST | `/notifications/mark-all-read/` | Mark all notifications as read |
| PATCH | `/notifications/{id}/` | Update notification read status |
| DELETE | `/notifications/{id}/` | Delete a notification |

Notifications are automatically generated when scheduled task or document reminders become due. Each reminder can create only one associated in-app notification.

Notifications are restricted to their owning authenticated user.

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

A reminder log belongs to a user and is associated with exactly one task or one document. It stores the reminder type, target deadline/expiry boundary, scheduled time, unique deduplication key, delivery status (`pending`, `sent`, `failed`, and `skipped`), attempt count, sent timestamp, and last error. Deleting the associated task or document cascades to its reminder records.

### Notification

A notification belongs to one user and stores its title, message, notification type, read status, optional read timestamp, and creation timestamp.

A notification can optionally reference a task, a document, and one reminder log. The one-to-one relationship with ReminderLog prevents multiple in-app notifications from being created for the same reminder.

Deleting a task or document preserves the notification record and clears its corresponding relationship. Deleting the associated reminder log also preserves the notification.

### FocusSession

A focus session belongs to one user and may optionally reference one of that user's tasks. It stores the session type (`focus`, `short_break`, or `long_break`), status (`running`, `paused`, `completed`, or `cancelled`), planned duration, accumulated elapsed seconds, start time, last resume time, end time, and timestamps.

The database enforces a positive planned duration and at most one running or paused session per user. Deleting a linked task leaves the session record intact and clears its task relationship.

### Goal

A goal belongs to one user and stores its title, description, category, target value, current value, unit, optional target date, status, completion timestamp, and timestamps.

Its progress percentage is calculated from current value and target value, capped at 100%. The goal status is automatically updated according to its progress:

- `not_started`: Current value is zero.
- `in_progress`: Current value is greater than zero but below the target.
- `completed`: Current value has reached or exceeded the target.

### GoalMilestone

A milestone belongs to one goal and stores its title, description, completion state, display order, completion timestamp, and timestamps.

Milestone completion is tracked separately and does not automatically modify the goal's numerical progress. Deleting a goal also deletes its associated milestones.

### Analytics

Analytics does not introduce a separate database model. It aggregates existing records from the Task, Project, FocusSession, and Goal models.

Daily activity is grouped by local calendar date and includes:

- Tasks created.
- Completed focus minutes.
- Completed focus sessions.
- Goals completed.

### UserPreference

A user preference record belongs to one user through a one-to-one relationship. It stores independent boolean settings for in-app notifications, task email reminders, and document expiry email reminders.

All three preferences default to enabled. Preference records are created automatically when the authenticated user retrieves their settings.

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

Run the Accounts tests:

```bash
docker compose exec backend python manage.py test accounts
```

Run the Analytics API tests:

```bash
docker compose exec backend python manage.py test analytics
```

Run the Goals API tests:

```bash
docker compose exec backend python manage.py test goals
```

Run the Focus API tests:

```bash
docker compose exec backend python manage.py test focus
```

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

Inspect migrations:

```bash
docker compose exec backend python manage.py showmigrations
```

Build the frontend for production:

```bash
docker compose run --rm frontend npm run build
```

The Accounts test module contains 17 tests covering authentication, profile updates, password changes, and notification preferences.

The complete backend test suite most recently passed all 101 tests.

The frontend production build completed successfully after Settings integration.

Settings functionality was also manually tested in the browser, including profile persistence, password change and login, notification preference persistence, and responsive layouts.

## Development workflow

When adding or updating a feature:

1. Make the code change locally.
2. Run Django checks and migrations when backend models change.
3. Run the relevant backend tests and the full backend test suite.
4. Run the frontend production build when frontend files change.
5. Test API behaviour in Postman.
6. Test the full user flow in the browser, including refresh/persistence where relevant.
7. Review `git status` and ensure `.env`, uploaded media, and other secrets are not staged.
8. Commit the changes with a clear message and push to GitHub.
9. Update this README's implemented-features section and roadmap when a module changes status.

## Security notes

- Keep `.env` local and excluded from Git.
- Do not commit uploaded user documents from `backend/media/`.
- Use unique, strong Django and JWT signing keys.
- Do not expose JWT access tokens or refresh cookies.
- Keep user-owned data scoped to the authenticated user in backend querysets.
- Browser notifications require the user's permission. Sound playback may require an explicit user interaction to initialize browser audio.
- The current Focus alerts work while the app/browser is running and the tested page is in a background tab. They are not a replacement for Web Push and are not guaranteed after the browser is fully closed.
- The current Docker Compose setup uses Django's development server and is intended for local development, not production deployment. Production deployment requires a production-grade server, secure environment configuration, HTTPS, a reviewed deployment setup, durable background-task operations, and a production email provider.
- Mailpit is a local testing service and is not a production email delivery provider.

## Project progress

This README is the central project overview and development log. Update it as FlowSpace evolves so that the repository always explains what is implemented, what is being tested, and what is still planned.

**Last documentation update:** 31 December 2026