# EventHive API

A REST API for an event and ticket booking platform. Organizers create and manage events; attendees browse events, book tickets with live seat tracking, and cancel their bookings.

Built with **Node.js, TypeScript, Express 5 and PostgreSQL** using raw parameterized SQL (no ORM).

| | Link |
| :--- | :--- |
| Live API | https://event-hive-cbzk.onrender.com |
| Interview Video | https://drive.google.com/drive/folders/17HE-9SRbmUUQF8EWW9h-h0X3MX4vuWSV |
| Repository | https://github.com/aihridoy/event-hive |

---

## Features

- JWT authentication with role-based access (`attendee`, `organizer`)
- Passwords hashed with bcrypt (10 salt rounds); never returned in any response
- Event CRUD for organizers, with ownership checks
- Public event listing with case-insensitive search on title and description
- Ticket booking with automatic seat validation and price calculation
- Booking and cancellation run inside database transactions, so seat counts always stay consistent
- Request validation with Zod and a central error handler with a consistent JSON response shape

## Tech Stack

| Area | Choice |
| :--- | :--- |
| Runtime | Node.js 24 |
| Language | TypeScript (strict mode) |
| Framework | Express 5 |
| Database | PostgreSQL (Neon), native `pg` Pool |
| Auth | jsonwebtoken, bcrypt |
| Validation | Zod |

## Architecture

Feature-based modules, each split into layers: `route → controller → service → repository`.

- **Route**: URL, middleware (auth, validation) and controller
- **Controller**: reads the request, sends the response
- **Service**: business rules (ownership, seats, dates)
- **Repository**: the only layer that runs SQL

```text
├── schema.sql
├── .env.example
└── src/
    ├── app.ts                  # Express app, middleware, routes
    ├── server.ts               # DB check, then start listening
    ├── config/
    │   ├── env.ts              # validated environment variables
    │   └── db.ts               # pg Pool
    ├── middleware/
    │   ├── auth.middleware.ts      # JWT verify + role check
    │   ├── validate.middleware.ts  # Zod body validation
    │   ├── notFound.middleware.ts  # unknown routes -> 404
    │   └── error.middleware.ts     # central error handler
    ├── utils/
    │   ├── AppError.ts
    │   ├── parseId.ts
    │   └── sendResponse.ts
    ├── types/
    │   └── express.d.ts        # adds req.user
    ├── routes/
    │   └── index.ts            # mounts all modules under /api/v1
    └── modules/
        ├── auth/
        ├── event/
        └── booking/            # each: route, controller, service, repository, validation, interface
```

---

## Getting Started

### Prerequisites

- Node.js 24.x
- A PostgreSQL database (for example a free [Neon](https://neon.tech) project)

### Installation

```bash
git clone https://github.com/aihridoy/event-hive.git
cd event-hive
npm install
```

### Environment Variables

Copy the example file and fill in your own values:

```bash
cp .env.example .env
```

```env
DATABASE_URL=postgresql://user:password@host/dbname?sslmode=verify-full
JWT_SECRET=replace_with_long_random_string
JWT_EXPIRES_IN=7d
PORT=8080
```

| Variable | Required | Description |
| :--- | :--- | :--- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Yes | Secret used to sign tokens (use a long random string) |
| `JWT_EXPIRES_IN` | Yes | Token lifetime, for example `7d` |
| `PORT` | No | Server port (defaults to `5000`) |

### Database Setup

Create the tables, constraints, indexes and `updated_at` triggers:

```bash
psql "$DATABASE_URL" -f schema.sql
```

On Neon you can also paste the contents of `schema.sql` into the SQL Editor and run it.

### Run

```bash
npm run dev        # development, with auto-reload
npm run build      # compile TypeScript to dist/
npm start          # run the compiled build
npm run typecheck  # type-check without building
```

The server checks the database connection first and only starts listening if it succeeds. `GET /` returns a health message.

### Deploying to Render

| Setting | Value |
| :--- | :--- |
| Build Command | `npm install --include=dev && npm run build` |
| Start Command | `npm start` |
| Environment | `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN` |

Render provides `PORT` automatically. There is no `.env` file in production; variables are set in the Render dashboard.

---

## API Reference

**Base URL:** `/api/v1`

Protected routes need a JWT in the `Authorization` header. Both formats are accepted:

```text
Authorization: Bearer <JWT_TOKEN>
Authorization: <JWT_TOKEN>
```

### Endpoint Summary

| # | Method | Endpoint | Access |
| :--- | :--- | :--- | :--- |
| 1 | POST | `/auth/signup` | Public |
| 2 | POST | `/auth/login` | Public |
| 3 | POST | `/events` | Organizer |
| 4 | GET | `/events` | Public |
| 5 | GET | `/events/:id` | Public |
| 6 | PATCH | `/events/:id` | Organizer (owner) |
| 7 | DELETE | `/events/:id` | Organizer (owner) |
| 8 | POST | `/bookings` | Attendee or Organizer |
| 9 | GET | `/bookings` | Any logged-in user |
| 10 | PATCH | `/bookings/:id/cancel` | Booking owner |

### Response Format

Success:

```json
{
  "success": true,
  "message": "Operation description",
  "data": {}
}
```

Error (the `errors` array appears on validation failures):

```json
{
  "success": false,
  "message": "Validation Error",
  "errors": [{ "field": "tickets_booked", "message": "Tickets booked must be greater than 0" }]
}
```

Stack traces and raw SQL errors are never sent to the client.

---

### Auth

#### 1. Register

`POST /api/v1/auth/signup` · Public

`role` is optional and defaults to `attendee`. Only `attendee` and `organizer` are accepted.

```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

**201 Created**

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "role": "organizer",
    "created_at": "2026-11-15T09:00:00.000Z",
    "updated_at": "2026-11-15T09:00:00.000Z"
  }
}
```

**Errors:** `400` validation failure · `409` email already registered

#### 2. Login

`POST /api/v1/auth/login` · Public

```json
{
  "email": "sarah@eventhive.com",
  "password": "securePassword123"
}
```

**200 OK**

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com",
      "role": "organizer"
    }
  }
}
```

**Errors:** `400` validation failure · `401` invalid email or password (same message for both cases)

---

### Events

#### 3. Create Event

`POST /api/v1/events` · Organizer only

`organizer_id` is taken from the token, and `available_seats` starts equal to `total_seats`.

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.00
}
```

**201 Created**

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

**Errors:** `400` validation failure · `401` missing/invalid token · `403` caller is not an organizer

#### 4. Get All Events

`GET /api/v1/events` or `GET /api/v1/events?search=TypeScript` · Public

`search` is optional: a case-insensitive partial match on `title` or `description`. Results are newest first.

**200 OK**

```json
{
  "success": true,
  "message": "Events retrieved successfully",
  "data": [
    {
      "id": 1,
      "title": "TypeScript Advanced Architecture",
      "description": "Deep dive into enterprise TS patterns and modular design.",
      "category": "tech",
      "date": "2026-12-10T10:00:00.000Z",
      "location": "Dhaka Tech Hub",
      "total_seats": 50,
      "available_seats": 50,
      "price": "1500.00",
      "organizer_id": 1,
      "created_at": "2026-11-15T10:30:00.000Z",
      "updated_at": "2026-11-15T10:30:00.000Z"
    }
  ]
}
```

No matches returns `200` with `"data": []`.

#### 5. Get Event by ID

`GET /api/v1/events/:id` · Public

**200 OK**

```json
{
  "success": true,
  "message": "Event retrieved successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "organizer": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com"
    },
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

**Errors:** `400` invalid id · `404` event not found

#### 6. Update Event

`PATCH /api/v1/events/:id` · Organizer who owns the event

Updatable fields: `title`, `description`, `category`, `date`, `location`, `total_seats`, `price`. At least one is required; fields not sent stay unchanged.

```json
{
  "title": "TypeScript Masterclass",
  "total_seats": 60
}
```

**Seat rule:** when `total_seats` changes, `available_seats = new total_seats - confirmed tickets sold`. If the new total is lower than the tickets already sold, the request is rejected with `400`. Changing `price` only affects future bookings.

**200 OK**

```json
{
  "success": true,
  "message": "Event updated successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Masterclass",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 60,
    "available_seats": 60,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T11:00:00.000Z"
  }
}
```

**Errors:** `400` validation failure / empty body / `total_seats` below tickets sold · `401` · `403` not the owner · `404` event not found

#### 7. Delete Event

`DELETE /api/v1/events/:id` · Organizer who owns the event

An event with `confirmed` bookings cannot be deleted. Its `cancelled` bookings are removed together with it.

**200 OK**

```json
{
  "success": true,
  "message": "Event deleted successfully",
  "data": null
}
```

**Errors:** `400` invalid id / event has confirmed bookings · `401` · `403` not the owner · `404` event not found

---

### Bookings

#### 8. Book Tickets

`POST /api/v1/bookings` · Attendee or Organizer

```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```

**Rules**

1. The event must exist (`404`).
2. Organizers cannot book their own events (`403`).
3. The event date must not have passed (`400`).
4. Enough seats must be available (`400`, "Insufficient available seats for this event").
5. `total_price = event.price × tickets_booked`.
6. Seats are reduced and the booking is saved as `confirmed` in one transaction.

**201 Created**

```json
{
  "success": true,
  "message": "Tickets booked successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "confirmed",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T11:15:00.000Z"
  }
}
```

**Errors:** `400` validation failure / insufficient seats / event already passed · `401` · `403` organizer booking own event · `404` event not found

#### 9. Get My Bookings

`GET /api/v1/bookings` · Any logged-in user

Returns only the caller's bookings, newest first, each with a nested `event`.

**200 OK**

```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "TypeScript Masterclass",
        "date": "2026-12-10T10:00:00.000Z",
        "location": "Dhaka Tech Hub"
      },
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2026-11-15T11:15:00.000Z"
    }
  ]
}
```

No bookings returns `200` with `"data": []`.

**Errors:** `401` missing/invalid token

#### 10. Cancel Booking

`PATCH /api/v1/bookings/:id/cancel` · The user who made the booking

The status becomes `cancelled` and the tickets are returned to the event's `available_seats` in one transaction.

**200 OK**

```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "cancelled",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T12:00:00.000Z"
  }
}
```

**Errors:** `400` invalid id / event already started · `401` · `403` booking belongs to another user · `404` booking not found · `409` already cancelled

---

## HTTP Status Codes

| Code | When |
| :--- | :--- |
| `200` | Successful GET, PATCH, DELETE |
| `201` | Resource created |
| `400` | Validation failure, invalid id, insufficient seats, event already passed, seats below tickets sold, delete blocked by bookings |
| `401` | Missing, invalid or expired token; wrong login credentials |
| `403` | Wrong role, booking own event, or acting on another user's resource |
| `404` | Event, booking or route not found |
| `409` | Email already registered, booking already cancelled |
| `500` | Unexpected server error (generic message only) |
