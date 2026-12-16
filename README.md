# Student Project Management Platform

A full-stack academic workspace for college students, faculty guides, and administrators to manage, track, submit, and evaluate university projects.

## Features by Role

- **Student**: Create and manage academic projects, form project teams and assign team leaders, manage project tasks with automatic progress calculation, upload PDF/DOC/DOCX reports and GitHub repository links, and view faculty feedback.
- **Faculty / Project Guide**: Monitor assigned student projects, inspect task completion and team rosters, download submitted project reports, and approve submissions or request revisions with dated comments.
- **Administrator**: Manage student and faculty user accounts, inspect user details, audit all platform projects, and assign faculty guides to projects.

## Tech Stack

- **Frontend**: React 19, Vite, Tailwind CSS, React Router, Axios, Lucide React
- **Backend**: Node.js, Express.js, Multer, `@supabase/supabase-js`
- **Database & Services**: Supabase PostgreSQL, Supabase Auth, Supabase Storage, Row Level Security (RLS), plus automatic local SQLite persistence when Supabase environment variables are left unset for previewing.

---

## Project Structure

```text
├── backend/
│   ├── src/
│   │   ├── config/          # Environment and Supabase client configuration
│   │   ├── controllers/     # REST API request handlers
│   │   ├── middleware/      # Auth, RBAC, and file upload middleware
│   │   ├── routes/          # Express route definitions
│   │   ├── services/        # Supabase and local SQLite repositories
│   │   ├── utils/           # Token helpers, error handling, validators
│   │   └── app.js           # Express application factory
│   ├── server.js            # Standalone Express backend entry point
│   ├── package.json
│   └── .env.example
├── database/
│   └── schema.sql           # Complete Supabase SQL schema, triggers, RLS, and Storage bucket
├── src/
│   ├── components/          # Reusable UI components
│   ├── context/             # Authentication & session state
│   ├── layouts/             # Role-aware sidebar + navbar shell
│   ├── pages/               # Student, Faculty, Admin, and Public pages
│   ├── services/            # Axios API client
│   ├── types/               # Data model interfaces
│   └── utils/               # Progress math, formatting, and unit tests
├── server.ts                # Unified full-stack server (Express API + Vite on port 3000)
├── package.json
└── .env.example
```

---

## Local Setup in VS Code

### 1. Create a Supabase Project

1. Create a new project in [Supabase](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard, paste the contents of `database/schema.sql`, and run it.
   - This creates `profiles`, `teams`, `team_members`, `projects`, `tasks`, `submissions`, and `feedback` tables, indexes, triggers, Row Level Security (RLS) policies, and the private `project-documents` Storage bucket.
3. In **Project Settings -> API**, copy:
   - `Project URL` (`SUPABASE_URL`)
   - `anon public` key (`SUPABASE_ANON_KEY`)
   - `service_role` key (`SUPABASE_SERVICE_ROLE_KEY`) — **keep strictly on the backend!**

### 2. Configure Environment Variables

Copy `.env.example` to `.env` in the root directory (and `backend/.env.example` to `backend/.env` if running the backend standalone):

```env
PORT=3000
APP_URL=http://localhost:3000
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
SUPABASE_STORAGE_BUCKET=project-documents
SESSION_SECRET=replace-with-a-random-64-char-secret
```

> **Local Preview Mode**: If `SUPABASE_URL` is left empty, the Express backend automatically persists all accounts, projects, teams, tasks, submissions, and uploaded PDF/DOC/DOCX files to a local SQLite database in `.data/platform.sqlite`.

### 3. Run the Application Locally

**Option A: Unified Full-Stack Server (Recommended)**

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

**Option B: Separate Backend and Frontend Terminals**

Terminal 1 (Backend):
```bash
cd backend
npm install
npm run dev
```

Terminal 2 (Frontend):
```bash
npm install
VITE_API_URL=http://localhost:5000/api npx vite --port 5173
```

### 4. Create the First Administrator Account

Public registration (`/register`) strictly permits `student` and `faculty` roles.
When no administrator exists yet:
1. Open `/setup-admin` (or click **Claim Initial Administrator Account** on the sign-in screen).
2. Enter the administrator details and password.
3. Once created, the `/setup-admin` route permanently locks itself.

*(Alternatively, in Supabase SQL Editor, promote an existing user via `UPDATE public.profiles SET role = 'admin' WHERE email = 'admin@university.edu';`.)*

---

## Running Unit Tests

```bash
npm test
node --test backend/src/utils/validators.test.js
```
