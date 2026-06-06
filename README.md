# SafeTrack: Digital Incident and Near-Miss Reporting System

SafeTrack is a full-stack workplace safety reporting platform built with HTML, CSS, JavaScript, Node.js, Express.js, and MongoDB. It lets employees submit incidents, near misses, and hazards while supervisors and admins review cases, assign responsibility, add corrective actions, and track analytics.

## Tech Stack

- Frontend: HTML, CSS, JavaScript
- Backend: Node.js, Express.js
- Database: MongoDB, Mongoose
- Authentication: JWT, bcryptjs
- Uploads: Multer
- Charts: Chart.js
- Email-ready notifications: Nodemailer
- Security: Helmet, CORS, express-rate-limit

## Features

- Role-based login for reporter, supervisor, and admin
- Reporter incident, near-miss, and hazard submission
- Evidence upload support for images, PDFs, and text files
- Incident status lifecycle: submitted, under review, assigned, resolved, closed
- Supervisor/admin case review with severity updates
- Corrective action tracking with owner, due date, and status
- Public and internal comments
- Admin user approval and deactivation workflow
- Dashboard analytics for status, severity, department, recent reports, and trends
- Notification records for assignments, comments, status updates, and new reports
- Audit logging for important actions

## Quick Start

Install dependencies:

```bash
npm install
```

Start MongoDB locally, then seed demo data:

```bash
npm run seed
```

Run the app:

```bash
npm run dev
```

Open:

```text
http://localhost:5000
```

The app defaults to:

```text
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/safetrack
ADMIN_SETUP_CODE=SAFEADMIN2026
```

You can copy `.env.example` to `.env` and customize values.

## Demo Accounts

```text
Admin: admin@safetrack.local / Password@123
Supervisor: supervisor@safetrack.local / Password@123
Reporter: reporter@safetrack.local / Password@123
```

## Folder Structure

```text
safetrack-incident-reporting-system/
  public/
    css/
    js/
    uploads/
    dashboard.html
    incidents.html
    report.html
    admin.html
    login.html
  src/
    config/
    controllers/
    middleware/
    models/
    routes/
    utils/
    app.js
    server.js
    seed.js
```

## API Overview

```text
POST   /api/auth/register
POST   /api/auth/login
GET    /api/auth/me

GET    /api/dashboard/overview

GET    /api/incidents
POST   /api/incidents
GET    /api/incidents/:id
PATCH  /api/incidents/:id/status
PATCH  /api/incidents/:id/assign
POST   /api/incidents/:id/actions
PATCH  /api/incidents/:id/actions/:actionId
POST   /api/incidents/:id/comments

GET    /api/users
GET    /api/users/assignees
PATCH  /api/users/:id/status

GET    /api/notifications
PATCH  /api/notifications/:id/read
PATCH  /api/notifications/read-all
```

## Resume Bullet

Built SafeTrack, a full-stack digital incident and near-miss reporting system using Node.js, Express.js, MongoDB, and vanilla JavaScript, implementing JWT authentication, role-based access control, evidence uploads, corrective action workflows, admin approvals, analytics dashboards, notifications, and audit logging.

## GitHub Submission

Recommended repository name:

```text
safetrack-incident-reporting-system
```

Use these commands from inside this project folder:

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/safetrack-incident-reporting-system.git
git push -u origin main
```

Before pushing, do not commit `.env`, `node_modules`, uploaded evidence files, or server logs. They are already covered by `.gitignore`.

## Interview Talking Points

- Explain how JWT is issued during login and checked by protected Express middleware.
- Explain how role-based access control separates reporters, supervisors, and admins.
- Explain the MongoDB models: User, Incident, Notification, and AuditLog.
- Explain how incident lifecycle status changes are stored in both the incident document and timeline array.
- Explain how Multer stores uploaded evidence and links files to incidents.
- Explain how dashboard analytics use MongoDB aggregation.
- Explain how validation, rate limiting, Helmet, and password hashing improve security.
