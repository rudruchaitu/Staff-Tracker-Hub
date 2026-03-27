# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server
│   └── attendance-app/     # Staff Attendance Management React app
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Application: Staff Attendance Management

A full-stack attendance management web app with:

### Features
- **Signup**: Full Name, Mobile (10-digit unique), Location, Role (Staff/Manager)
- **Login**: OTP-based login (OTP shown in toast for demo purposes)
- **Attendance**: GPS location capture, one-per-day limit, "already marked" protection
- **Admin Dashboard**: Stats cards, filters (location/date/time), attendance table, View Location links
- **Export**: CSV and Excel (.xlsx) download
- **Role-based Access**: Admin vs Staff routing

### Routes
- `/` → redirects to `/login`
- `/signup` — Staff signup
- `/login` — OTP login
- `/attendance` — Mark attendance (staff only)
- `/admin/login` — Admin login (username: admin, password: admin123)
- `/admin` — Admin dashboard

### API Endpoints (`/api`)
- `POST /auth/signup` — Register new user
- `POST /auth/login/request-otp` — Request OTP
- `POST /auth/login/verify-otp` — Verify OTP & get JWT
- `POST /auth/admin/login` — Admin login
- `POST /attendance/mark` — Mark attendance with GPS
- `GET /attendance/today?userId=X` — Check today's status
- `GET /admin/attendance` — All records with filters
- `GET /admin/stats` — Dashboard statistics
- `GET /admin/export?format=csv|xlsx` — Download report
- `GET /admin/locations` — Unique locations list

### Database Tables
- `users` — Staff accounts (id, fullName, mobileNumber, location, role)
- `attendance` — Records (userId, latitude, longitude, address, date, time, status)
- `otps` — OTP codes (userId, otp, used, expiresAt)

### Authentication
- Staff: JWT stored in localStorage (`attendance_user`)
- Admin: JWT with separate secret, role=admin
- Admin credentials: username=`admin`, password=`admin123`

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server with routes for auth, attendance, and admin.

- Entry: `src/index.ts`
- Routes: `src/routes/{health,auth,attendance,admin}.ts`
- Extra deps: `xlsx`, `jsonwebtoken`

### `artifacts/attendance-app` (`@workspace/attendance-app`)

React + Vite frontend.

- Pages: signup, login, attendance, admin-login, admin-dashboard
- Extra deps: react-hook-form, @hookform/resolvers, framer-motion, date-fns

### `lib/db` (`@workspace/db`)

Database layer with 3 tables: users, attendance, otps.
