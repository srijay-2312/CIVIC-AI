# CivicAI — Smart Civic Issue Reporting Platform

CivicAI is a prototype civic-issue reporting and management platform. Citizens can submit local infrastructure and public-service issues, while administrators can review, prioritize, and update reports through role-scoped dashboards.

## What it does

- Citizen and administrator login flows.
- Civic report submission with issue type, location, landmark, notes, and duplicate-report context.
- Issue categorization and heuristic severity scoring.
- Department routing for roads, sanitation, electrical, water, and general grievances.
- Report status tracking: Open, In Progress, and Resolved.
- Role-scoped report access for citizens, department administrators, police users, and super administrators.
- Report statistics and an in-app assistant interface.

## Important: how the current AI prototype works

The current report-analysis engine in `ai-engine.js` is **rule-based and heuristic**, not a trained machine-learning or computer-vision model. It estimates an issue category from the uploaded filename and text notes, then adjusts a base severity using note keywords and the duplicate-report count. The selected image itself is not passed to an image-recognition model.

The citizen/admin assistant logic is also implemented with predefined keyword and data-based rules. Treat its output as decision-support for a prototype, not as an authoritative assessment of civic hazards or emergency situations.

## Technology stack

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, vanilla JavaScript |
| Backend | Node.js, Express |
| Database | SQLite database file via `sql.js` |
| Authentication | JSON Web Tokens (JWT) |
| Password hashing | `bcryptjs` |
| Development server | Nodemon |

## Architecture

```text
Browser (index.html, styles.css, app.js)
        |
        | HTTP / JSON
        v
api-client.js  --->  http://localhost:3001/api
                         |
                         v
                  Express server
                   /          \
              /api/auth    /api/reports
                   \          /
                    v        v
                  sql.js / SQLite
                    civicai.db
```

The backend creates the SQLite database and required tables on first startup. The database file is stored at `backend/civicai.db`.

## Prerequisites

- Node.js 18 or newer
- npm

## Environment configuration

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | Backend HTTP port | `3001` |
| `JWT_SECRET` | Secret used to sign authentication tokens | Required |
| `CORS_ORIGIN` | Comma-separated frontend origin allowlist | `http://localhost:5500` |

## Run locally

### 1. Start the backend

Open a terminal:

```bash
cd backend
npm install
```

Set a strong JWT secret and, when needed, the comma-separated allowed frontend origins before starting the server.

**Windows PowerShell**
```powershell
$env:JWT_SECRET = "replace-with-a-long-random-secret"
$env:CORS_ORIGIN = "http://localhost:5500"
npm run dev
```

**macOS / Linux**
```bash
JWT_SECRET="replace-with-a-long-random-secret" CORS_ORIGIN="http://localhost:5500" npm run dev
```

The API starts at `http://localhost:3001` by default. Check:

```text
GET http://localhost:3001/api/health
```

You can set `PORT` to use a different backend port. `CORS_ORIGIN` accepts a comma-separated allowlist and defaults to `http://localhost:5500`. The current frontend API client is configured for `http://localhost:3001/api`; update `api-client.js` if you change that address.

### 2. Serve the frontend

In a second terminal, from the repository root:

```bash
python -m http.server 5500
```

Open `http://localhost:5500` in your browser. The frontend is static HTML/CSS/JavaScript and should be served over HTTP rather than opened directly as a local file.

## API overview

All endpoints are served from `http://localhost:3001/api`.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Backend health check |
| POST | `/auth/login` | Authenticate and receive a JWT |
| GET | `/auth/me` | Return the authenticated user |
| GET | `/reports` | List reports visible to the current user; supports filters |
| POST | `/reports` | Submit a citizen report |
| GET | `/reports/:id` | Get a report and its status history |
| PATCH | `/reports/:id/status` | Update report status for permitted roles |
| DELETE | `/reports/:id` | Delete a report (super-admin only) |
| GET | `/reports/stats` | Get aggregate statistics for non-citizen roles |

Protected endpoints require an `Authorization: Bearer <token>` header.

## Project structure

```text
CIVIC-AI/
├── index.html             # Application UI
├── styles.css             # UI styling
├── app.js                 # Frontend interactions and dashboard logic
├── ai-engine.js           # Rule-based analysis and assistant logic
├── api-client.js          # Frontend API wrapper
├── data.js                # Frontend demo data
└── backend/
    ├── server.js          # Express entry point
    ├── db.js              # sql.js database, schema, and seed logic
    ├── package.json
    └── routes/
        ├── auth.js        # Login and JWT middleware
        └── reports.js     # Report API and role-based access
```

## Security and deployment notes

This is a prototype, not a production-ready civic service. Before deployment:

- Configure a unique, high-entropy `JWT_SECRET`; the backend refuses to start if it is missing.
- Keep `CORS_ORIGIN` restricted to trusted frontend origins; it defaults to `http://localhost:5500` for local development.
- Review authentication, authorization, validation, rate limiting, logging, and error handling.
- Do not expose real citizen data or credentials in demo fixtures.
- Replace heuristic report scoring with validated models and human review before using it for operational decisions.
- Configure HTTPS and persistent, backed-up storage for the database.

## License

No license file is currently included. Contact the repository owner before reusing or redistributing this project.
