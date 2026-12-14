# School Management Backend

A RESTful backend for managing a school portal. It provides authentication, student and teacher records, academic sessions, subjects, enrollments, teacher assignments, attendance, assessments, results, and report cards.

## Technology stack

- Node.js and Express 5
- PostgreSQL
- Prisma ORM
- Zod request validation
- JWT bearer authentication
- bcrypt password hashing
- Helmet and CORS

## Features

- Role-based access control for administrators, teachers, students, and parents
- Student and teacher account/profile management
- Academic session and subject management
- Class enrollment and teacher assignment management
- Teacher attendance and assessment recording
- Draft, submitted, approved, and published result workflows
- Report-card generation, teacher comments, approval, and publication
- Pagination and filtering on collection endpoints
- Centralized JSON success and error responses

---

## Requirements

- Node.js 18 or later
- npm
- PostgreSQL

## Installation

```bash
npm install
```

Create a `.env` file in the project root:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE"
JWT_SECRET="replace-with-a-random-secret-at-least-32-characters"
JWT_EXPIRES_IN="1d"
FRONTEND_URL="http://localhost:3000"
```

Environment variable rules:

| Variable | Required | Default | Description |
|---|---:|---|---|
| `PORT` | No | `5000` | HTTP server port |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |
| `DATABASE_URL` | Yes | - | PostgreSQL connection URL |
| `JWT_SECRET` | Yes | - | JWT signing key; minimum 32 characters |
| `JWT_EXPIRES_IN` | No | `1d` | JWT lifetime, for example `1d` or `12h` |
| `FRONTEND_URL` | No | `http://localhost:3000` | Allowed CORS origin |

Initialize the database:

```bash
npm run prisma:generate
npm run prisma:migrate
```

## Running the API

Development mode with automatic restart:

```bash
npm run dev
```

Production-style start:

```bash
npm start
```

The default server address is `http://localhost:5000`. A running server exposes:

```text
GET /api/v1/health
```

## Creating the first administrator

Set bootstrap variables and run:

```bash
BOOTSTRAP_ADMIN_NAME="School Administrator"
BOOTSTRAP_ADMIN_EMAIL="admin@school.edu"
BOOTSTRAP_ADMIN_PASSWORD="A-Strong-Password-123"
npm run admin:create
```

On Windows PowerShell, set the variables first:

```powershell
$env:BOOTSTRAP_ADMIN_NAME="School Administrator"
$env:BOOTSTRAP_ADMIN_EMAIL="admin@school.edu"
$env:BOOTSTRAP_ADMIN_PASSWORD="A-Strong-Password-123"
npm run admin:create
```

The bootstrap password must be at least 12 characters. The script creates a new account only; it does not overwrite or change an existing email.

## Authentication

All protected endpoints require this header:

```http
Authorization: Bearer <jwt>
```

Obtain a token by logging in:

```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "admin@school.edu",
  "password": "A-Strong-Password-123"
}
```

Example response:

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "<jwt>",
    "user": {
      "id": "uuid",
      "fullName": "School Administrator",
      "email": "admin@school.edu",
      "role": "ADMIN",
      "status": "ACTIVE"
    }
  }
}
```

## Roles and permissions

| Role | Typical access |
|---|---|
| `ADMIN` | Manage people, sessions, subjects, enrollments, assignments, and report cards |
| `TEACHER` | Record attendance, manage assessments and results, and comment on assigned report-card subjects |
| `STUDENT` | View personal published report cards |
| `PARENT` | View published report cards for linked children |

An inactive, suspended, or missing account cannot authenticate. Bearer tokens for inactive accounts are rejected.

## API conventions

**Base URL**

```text
http://localhost:5000/api/v1
```

**Successful response**

```json
{
  "success": true,
  "message": "Operation completed",
  "data": {}
}
```

**Validation or API error**

```json
{
  "success": false,
  "message": "Validation failed",
  "data": {
    "errors": [
      {
        "field": "email",
        "message": "A valid email address is required"
      }
    ]
  }
}
```

Common status codes:

| Status | Meaning |
|---|---|
| `200` | Request succeeded |
| `201` | Resource created |
| `400` | Invalid body or query parameters |
| `401` | Missing, invalid, or expired token |
| `403` | Valid token, but insufficient role or account status |
| `404` | Resource or endpoint not found |
| `409` | Duplicate or conflicting resource |
| `500` | Unexpected server error |

## Pagination

Collection endpoints generally accept:

| Query parameter | Type | Default | Rules |
|---|---|---:|---|
| `page` | integer | `1` | Greater than 0 |
| `limit` | integer | `10` | 1 to 100 |

Paginated responses include:

```json
{
  "page": 1,
  "limit": 10,
  "total": 25,
  "totalPages": 3
}
```

---

# API reference

## Health

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/health` | Public | API health and environment |

## Authentication and users

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/auth/login` | Public | Authenticate and receive a JWT |
| `GET` | `/users/me` | Authenticated | Retrieve the current user |
| `GET` | `/users/admin-check` | `ADMIN` | Confirm administrator access |

Example current-user response data:

```json
{
  "user": {
    "id": "uuid",
    "fullName": "User Name",
    "email": "user@school.edu",
    "role": "TEACHER",
    "status": "ACTIVE"
  }
}
```

## Students

All student routes require `ADMIN`.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/students` | Create a student and linked user account |
| `GET` | `/students` | List students |
| `GET` | `/students/:id` | Retrieve a student |
| `PATCH` | `/students/:id` | Update a student |
| `PATCH` | `/students/:id/deactivate` | Set student and linked user status to inactive |

Create payload:

```json
{
  "fullName": "Jane Student",
  "email": "jane@school.edu",
  "password": "A-Strong-Password-123",
  "admissionNumber": "ADM-2026-001",
  "dateOfBirth": "2012-05-10",
  "gender": "Female",
  "address": "12 School Road"
}
```

List query:

```text
GET /students?page=1&limit=10&status=ACTIVE&search=Jane
```

`status` accepts `ACTIVE`, `INACTIVE`, `SUSPENDED`, or `ALL`. The default is `ACTIVE`. Search matches admission number, full name, or email.

Update payload fields are optional, but at least one field is required:

```json
{
  "fullName": "Jane Smith",
  "admissionNumber": "ADM-2026-002",
  "address": "New address",
  "gender": "Female"
}
```

## Teachers

All teacher routes require `ADMIN`.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/teachers` | Create a teacher and linked user account |
| `GET` | `/teachers` | List teachers |
| `GET` | `/teachers/:id` | Retrieve a teacher |
| `PATCH` | `/teachers/:id` | Update a teacher |
| `PATCH` | `/teachers/:id/deactivate` | Set teacher and linked user status to inactive |

Create payload:

```json
{
  "fullName": "Alex Teacher",
  "email": "alex@school.edu",
  "password": "A-Strong-Password-123",
  "staffNumber": "STF-001",
  "qualification": "B.Ed Mathematics",
  "employmentDate": "2026-01-15"
}
```

List query:

```text
GET /teachers?page=1&limit=10&status=ACTIVE&search=Alex
```

`status` accepts `ACTIVE`, `INACTIVE`, `SUSPENDED`, or `ALL`. Search matches staff number, full name, or email.

## Academic sessions

All academic-session routes require `ADMIN`.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/academic-sessions` | Create an academic session |
| `GET` | `/academic-sessions` | List sessions |
| `GET` | `/academic-sessions/:id` | Retrieve a session |
| `PATCH` | `/academic-sessions/:id` | Update a session |
| `PATCH` | `/academic-sessions/:id/set-current` | Make this the current session |

Create payload:

```json
{
  "name": "2026/2027",
  "startDate": "2026-09-01",
  "endDate": "2027-07-31"
}
```

List query:

```text
GET /academic-sessions?page=1&limit=10&search=2026
```

The end date must be after the start date. Setting a session as current deactivates the current flag on every other session.

## Subjects

All subject routes require `ADMIN`.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/subjects` | Create a subject |
| `GET` | `/subjects` | List subjects |
| `GET` | `/subjects/:id` | Retrieve a subject |
| `PATCH` | `/subjects/:id` | Update a subject |

Create payload:

```json
{
  "name": "Mathematics",
  "code": "MTH",
  "description": "Core mathematics"
}
```

Subject codes are converted to uppercase and must be unique. List with:

```text
GET /subjects?page=1&limit=10&search=math
```

## Enrollments

All enrollment routes require `ADMIN`.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/enrollments` | Enroll a student in a class for a session |
| `GET` | `/enrollments` | List enrollments |
| `GET` | `/enrollments/:id` | Retrieve an enrollment |
| `PATCH` | `/enrollments/:id` | Move the enrollment to another class |

Create payload:

```json
{
  "studentId": "student-uuid",
  "schoolClassId": "class-uuid",
  "academicSessionId": "session-uuid"
}
```

A student can have only one enrollment for an academic session.

List query:

```text
GET /enrollments?page=1&limit=10&studentId=<uuid>&schoolClassId=<uuid>&academicSessionId=<uuid>
```

## Teacher assignments

All teacher-assignment routes require `ADMIN`.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/teacher-assignments` | Assign a teacher to a class and subject |
| `GET` | `/teacher-assignments` | List assignments |
| `GET` | `/teacher-assignments/:id` | Retrieve an assignment |
| `PATCH` | `/teacher-assignments/:id` | Update an assignment |
| `DELETE` | `/teacher-assignments/:id` | Remove an assignment |

Create payload:

```json
{
  "teacherId": "teacher-uuid",
  "schoolClassId": "class-uuid",
  "subjectId": "subject-uuid",
  "academicSessionId": "session-uuid"
}
```

List query:

```text
GET /teacher-assignments?page=1&limit=10&teacherId=<uuid>&schoolClassId=<uuid>&subjectId=<uuid>&academicSessionId=<uuid>
```

The same teacher/class/subject/session combination must be unique.

## Attendance

Attendance routes require `ADMIN` or `TEACHER`.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/attendance` | Record attendance |
| `GET` | `/attendance` | List attendance records |
| `GET` | `/attendance/:id` | Retrieve an attendance record |
| `PATCH` | `/attendance/:id` | Update status or remarks |

Create payload:

```json
{
  "studentId": "student-uuid",
  "schoolClassId": "class-uuid",
  "academicSessionId": "session-uuid",
  "date": "2026-12-14",
  "status": "PRESENT",
  "remarks": "Arrived on time"
}
```

Attendance status values:

| Value | Meaning |
|---|---|
| `PRESENT` | Student attended |
| `ABSENT` | Student did not attend |
| `LATE` | Student arrived late |
| `EXCUSED` | Absence was excused |

List query:

```text
GET /attendance?page=1&limit=10&studentId=<uuid>&schoolClassId=<uuid>&academicSessionId=<uuid>&status=PRESENT&date=2026-12-14&startDate=2026-12-01&endDate=2026-12-31
```

For teacher accounts, list and retrieve operations are restricted according to their assigned classes. The authenticated user is recorded as `recordedById`.

## Assessments

Assessment routes require `ADMIN` or `TEACHER`.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/assessments` | Create an assessment |
| `GET` | `/assessments` | List assessments |
| `GET` | `/assessments/:id` | Retrieve an assessment |
| `PATCH` | `/assessments/:id` | Update an assessment |

Create payload:

```json
{
  "title": "Midterm Test",
  "type": "TEST",
  "maxScore": 100,
  "assessmentDate": "2026-12-10",
  "schoolClassId": "class-uuid",
  "subjectId": "subject-uuid",
  "academicSessionId": "session-uuid",
  "term": 1
}
```

Assessment types:

| Value |
|---|
| `ASSIGNMENT` |
| `TEST` |
| `EXAM` |
| `OTHER` |

List query:

```text
GET /assessments?page=1&limit=10&schoolClassId=<uuid>&subjectId=<uuid>&academicSessionId=<uuid>&type=TEST&term=1
```

For teacher accounts, list and retrieve operations are restricted to assessments linked to the teacher's assignments.

## Results

Most result routes require `ADMIN` or `TEACHER`. Approval and publication are `ADMIN` only.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/results` | `ADMIN`, `TEACHER` | Record a student's score |
| `GET` | `/results` | `ADMIN`, `TEACHER` | List results |
| `GET` | `/results/:id` | `ADMIN`, `TEACHER` | Retrieve a result |
| `PATCH` | `/results/:id` | `ADMIN`, `TEACHER` | Edit a draft result |
| `PATCH` | `/results/:id/submit` | `ADMIN`, `TEACHER` | Submit a draft result |
| `PATCH` | `/results/:id/approve` | `ADMIN` | Approve a submitted result |
| `PATCH` | `/results/:id/publish` | `ADMIN` | Publish an approved result |

Create payload:

```json
{
  "studentId": "student-uuid",
  "assessmentId": "assessment-uuid",
  "score": 87.5,
  "grade": "A",
  "remarks": "Excellent work"
}
```

List query:

```text
GET /results?page=1&limit=10&studentId=<uuid>&assessmentId=<uuid>&status=PUBLISHED
```

Result statuses:

| Status | Allowed transition |
|---|---|
| `DRAFT` | Edit, then submit |
| `SUBMITTED` | Admin approval |
| `APPROVED` | Admin publication |
| `PUBLISHED` | No further workflow transition |

The authenticated user is recorded as `enteredById`. Teachers can manage only results linked to their assignments.

## Report cards

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/report-cards/generate` | `ADMIN` | Generate cards for a class/session/term |
| `GET` | `/report-cards` | `ADMIN` | List report cards with filters |
| `GET` | `/report-cards/:id` | `ADMIN`, `TEACHER`, `STUDENT`, `PARENT` | Retrieve a report card |
| `PATCH` | `/report-cards/:id/subjects/:subjectId/comment` | `TEACHER` | Add/update a subject comment |
| `PATCH` | `/report-cards/:id/administrator-remark` | `ADMIN` | Add/update the overall remark |
| `PATCH` | `/report-cards/:id/approve` | `ADMIN` | Approve a draft card |
| `PATCH` | `/report-cards/:id/publish` | `ADMIN` | Publish an approved card |
| `GET` | `/report-cards/my` | `STUDENT` | View own published report cards |
| `GET` | `/report-cards/children` | `PARENT` | View linked children's published cards |

Generate payload:

```json
{
  "schoolClassId": "class-uuid",
  "academicSessionId": "session-uuid",
  "term": 1
}
```

Generate, approval, and publication use these states:

| Status | Meaning |
|---|---|
| `DRAFT` | Generated or pending comments/remarks |
| `APPROVED` | Admin has approved the card |
| `PUBLISHED` | Visible to students and parents |

List query:

```text
GET /report-cards?page=1&limit=10&studentId=<uuid>&schoolClassId=<uuid>&academicSessionId=<uuid>&term=1&status=PUBLISHED
```

Teacher subject-comment payload:

```json
{
  "teacherComment": "Shows consistent improvement throughout the term."
}
```

Administrator remark payload:

```json
{
  "administratorRemark": "A commendable term. Keep working hard."
}
```

Teacher comments are intended for report-card subjects assigned to that teacher. Report cards should be generated after assessments and published results have been entered.

---

## Typical end-to-end workflow

1. Create the bootstrap administrator.
2. Log in and store the returned JWT.
3. Create one or more academic sessions and set the current session.
4. Create subjects and class records.
5. Create student and teacher accounts.
6. Enroll students in classes.
7. Assign teachers to class-subject combinations.
8. Create assessments.
9. Record student results as drafts.
10. Submit results, then have an administrator approve and publish them.
11. Generate report cards.
12. Add teacher subject comments and administrator remarks.
13. Approve and publish report cards.

## Database tools

Open Prisma Studio:

```bash
npm run prisma:studio
```

Generate the Prisma Client after schema changes:

```bash
npm run prisma:generate
```

Create and apply a development migration:

```bash
npm run prisma:migrate
```

## Data model overview

The Prisma schema includes:

- `User`, `Student`, `Teacher`, `Parent`, and `ParentStudent`
- `SchoolClass` and `Subject`
- `AcademicSession` and `ClassEnrollment`
- `TeacherAssignment`
- `Attendance`
- `Assessment` and `Result`
- `ReportCard` and `ReportCardSubject`
- `Announcement` and `AuditLog`

The current public HTTP routes cover users, students, teachers, academic sessions, subjects, enrollments, teacher assignments, attendance, assessments, results, and report cards. No standalone school-class HTTP routes are currently registered; class UUIDs must be supplied to routes that require a class.

## Project structure

```text
src/
  app.js                  Express app and route registration
  server.js               Database connection and HTTP server
  config/                 Environment validation
  controllers/            HTTP request/response handlers
  middleware/             Authentication, authorization, and validation
  routes/                 API route definitions
  schemas/                Zod request schemas
  services/               Database and business logic
  scripts/create-admin.js Administrator bootstrap script
  utils/jwt.js            JWT creation and verification
prisma/
  schema.prisma           PostgreSQL data model
  migrations/             Prisma migrations
```
