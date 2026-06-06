# SafeTrack Interview Notes

## One-minute Explanation

SafeTrack is a full-stack incident and near-miss reporting system for workplace safety. Employees can submit reports with severity, department, location, description, and evidence files. Supervisors and admins can review reports, assign cases, update status, add corrective actions, and monitor analytics. The backend is built with Express and MongoDB, while the frontend uses plain HTML, CSS, and JavaScript.

## Main Problem Solved

Manual incident reporting is slow, difficult to track, and weak for accountability. SafeTrack digitizes the workflow so each report has status tracking, ownership, history, and analytics.

## Database Design

User:

- Stores account details, role, department, status, and hashed password.

Incident:

- Stores report details, lifecycle status, evidence files, corrective actions, comments, and timeline.

Notification:

- Stores user-specific alerts for status changes, assignments, comments, and new reports.

AuditLog:

- Stores important system actions for accountability.

## Role Flow

Reporter:

- Submit reports
- Track own reports
- Add public comments

Supervisor:

- View reports
- Update status and severity
- Assign cases
- Add corrective actions
- Add public or internal comments

Admin:

- All supervisor abilities
- Approve, deactivate, or reject users

## Security Decisions

- Passwords are hashed using bcryptjs.
- JWT protects API routes.
- Express middleware checks user role before sensitive actions.
- Helmet adds secure HTTP headers.
- Rate limiting reduces brute-force and spam requests.
- File uploads are restricted by MIME type and size.

## Possible Enhancements

- PDF report export
- Excel analytics export
- Password reset flow
- Unit and integration tests
- Cloud deployment with MongoDB Atlas
- React frontend version
- Geo-location tagging
- AI-based severity prediction
