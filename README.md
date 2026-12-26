# FlowSpace

**FlowSpace** is an intelligent productivity and document-management workspace designed to bring tasks, projects, important documents, deadlines, and productivity insights together in one place.

The project is being developed as a full-stack SaaS application with a React frontend, Django REST Framework backend, and PostgreSQL database.

> **Project status:** Active development. Authentication, task management, project management, document management, OCR-based text extraction, and user-confirmed document date extraction are implemented. Documents, OCR, reminders, and the remaining productivity modules are planned for upcoming development phases.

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
- [Development workflow](#development-workflow)
- [Security notes](#security-notes)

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
- Automated API tests for authentication and document ownership.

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

### Development environment

- Docker Compose configuration for frontend, backend, and database.
- PostgreSQL health check and persistent database volume.
- Environment-variable based configuration.
- `.env.example` template for local setup.

## Planned features

These modules are part of the FlowSpace roadmap and are not yet complete. Their implementation will be documented here as development progresses.


- **Email reminders:** Notifications before and after document expiry and task deadlines.
- **Calendar:** Display tasks, project deadlines, and document renewal dates together.
- **Focus sessions:** Track focused work sessions and breaks.
- **Goals:** Set and monitor personal or professional goals.
- **Analytics:** Provide meaningful productivity summaries and trends.
- **Cloud file storage:** Evaluate Cloudflare R2 or another object-storage service for production.

## Technology stack

| Area | Technology |
|---|---|
| Frontend | React 19, Vite 8, Tailwind CSS 4 |
| UI icons | Lucide React |
| Backend | Python, Django 6, Django REST Framework |
| Authentication | djangorestframework-simplejwt |
| Document processing | PyMuPDF, Tesseract OCR, OpenCV |
| Database | PostgreSQL 17 |
| Database driver | psycopg |
| Cross-origin requests | django-cors-headers |
| Containers | Docker and Docker Compose |
| API testing | Postman |
| Version control | Git and GitHub |

## Project architecture

```text
FlowSpace/
│
├── backend/
│   ├── accounts/             # Registration, login, profile and authentication
│   ├── config/               # Django project settings and root URLs
│   ├── core/                 # Tasks, projects, serializers, APIs and migrations
│   ├── Dockerfile
│   ├── manage.py
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/       # Shared React components and authentication UI
│   │   ├── lib/              # API client and frontend utilities
│   │   ├── App.jsx
│   │   ├── dashboard.css
│   │   └── projects.css
│   ├── Dockerfile.dev
│   └── package.json
│
├── .env.example              # Safe template for required environment variables
├── .gitignore
├── docker-compose.yml
└── README.md
```

The structure above highlights the main application files; additional source files and migrations may exist inside these directories.

### High-level request flow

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
```

The backend associates tasks and projects with the authenticated user. Project progress is calculated from the tasks assigned to that project.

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

The backend container runs Django migrations during startup. PostgreSQL must pass its health check before the backend starts.

### 5. Check container status

```bash
docker compose ps
```

The database should show as `healthy`; the frontend and backend should show as running (`Up`).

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

## Development workflow

When adding or updating a feature:

1. Make the code change locally.
2. Run Django checks and migrations when backend models change.
3. Run the frontend production build:

   ```bash
   docker compose exec frontend npm run build
   ```

4. Test API behaviour in Postman.
5. Test the full user flow in the browser, including refresh/persistence where relevant.
6. Review `git status` and ensure `.env` and other secrets are not staged.
7. Commit the changes with a clear message and push to GitHub.
8. Update this README's implemented-features section and roadmap when a module changes status.

## Security notes

- Keep `.env` local and excluded from Git.
- Use unique, strong Django and JWT signing keys.
- Do not expose JWT access tokens or refresh cookies.
- Keep user-owned data scoped to the authenticated user in backend querysets.
- The current Docker Compose setup uses Django's development server and is intended for local development, not production deployment. Production deployment requires a production-grade server, secure environment configuration, HTTPS, and a reviewed deployment setup.

---

## Project progress

This README is the central project overview and development log. Update it as FlowSpace evolves so that the repository always explains what is implemented, what is being tested, and what is still planned.

**Last documentation update:** 25 December 2026
