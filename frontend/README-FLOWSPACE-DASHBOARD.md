# FlowSpace React Dashboard

This folder contains the React + Vite frontend dashboard for FlowSpace.

## Run with the existing root Docker Compose

Keep the root-level `FlowSpace/docker-compose.yml` as the single Compose file. It should build the frontend with:

```yaml
frontend:
  build:
    context: ./frontend
    dockerfile: Dockerfile.dev
  ports:
    - "5173:5173"
  volumes:
    - ./frontend:/app
    - frontend_node_modules:/app/node_modules
  environment:
    VITE_API_BASE_URL: "http://localhost:8000/api/v1"
```

The frontend calls `GET http://localhost:8000/api/v1/health/` to show backend connectivity in the top bar. Django CORS must allow `http://localhost:5173`.

Start/recreate the frontend from the FlowSpace root folder:

```bash
docker compose up -d --build frontend
```

Then open http://localhost:5173.

## Current dashboard functionality

- Responsive sidebar navigation and mobile drawer
- Workspace overview cards
- Search across preview tasks
- Create task dialog
- Mark tasks complete/incomplete
- Task list page
- Sample project progress, productivity chart and upcoming deadlines
- Django health-check status indicator

## Current limitations

The dashboard uses sample workspace data. New tasks and completion changes live in React state only; they are not stored in PostgreSQL. The other sidebar destinations are placeholders. Authentication, user-specific data, real tasks/projects/documents, and persistence will be added in subsequent development phases.
