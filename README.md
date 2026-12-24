# FocusTube

FocusTube is a learning-focused video site. It searches YouTube, classifies candidate videos, and displays videos the classifier labels educational. Videos play in an embedded YouTube player.

## Features

- Search YouTube for learning videos
- Classify videos before showing them
- Load videos in batches of 12
- Save videos and keep watch history in the current browser
- Create an account and manage your name through Neon-backed authentication

## Tech stack

- Frontend: React and Vite
- Backend: FastAPI and Python
- Database: Neon Postgres
- Authentication: bcrypt password hashing and bearer tokens
- Video source: YouTube Data API

## Local setup

### Requirements

- Python 3.12
- Node.js and npm
- A YouTube Data API key
- A Neon Postgres database for account authentication

### Backend

From the project root, open PowerShell and run:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Set these values in `backend/.env`:

```env
YOUTUBE_API_KEY=your_youtube_data_api_key
DATABASE_URL=your_neon_postgres_connection_string
AUTH_SECRET=your_random_secret_at_least_32_characters
FRONTEND_ORIGIN=http://localhost:5173
```

Generate a strong `AUTH_SECRET` in PowerShell with:

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
```

Copy the generated value into `backend/.env`. Do not use the example placeholder as a production secret.

Start the backend:

```powershell
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

The API runs at `http://localhost:8000`. Interactive API documentation is at `http://localhost:8000/docs`. The authentication table is created in Neon when the first account is created.

### Frontend

Open a second PowerShell window from the project root:

```powershell
cd frontend
npm install
npm run dev
```

Vite prints the local frontend URL, usually `http://localhost:5173`.

The frontend uses `http://localhost:8000` as its local API URL by default. To use another backend URL, set `VITE_API_URL` in the frontend environment.

## API routes

- `GET /recommendations` — search, classify, and rank educational video candidates
- `GET /youtube/search` — search YouTube and return classified results
- `POST /classify` — classify one video
- `POST /classify/batch` — classify a batch of videos
- `POST /auth/signup` — create an account
- `POST /auth/signin` — sign in
- `GET /auth/me` — get the signed-in account
- `PATCH /auth/profile` — update the account name

## Deploying with Vercel

Deploy the frontend and backend as two Vercel projects from the same GitHub repository.

### Frontend project

- Root directory: `frontend`
- Framework preset: Vite
- Environment variable: `VITE_API_URL` set to the deployed backend URL

### Backend project

- Root directory: `backend`
- Runtime: Python 3.12
- Environment variables:
  - `YOUTUBE_API_KEY`
  - `DATABASE_URL`
  - `AUTH_SECRET`
  - `FRONTEND_ORIGIN` set to the deployed frontend URL

The backend Vercel configuration includes the classifier model from `backend/ml` in the function bundle.

## Secrets

Keep `.env` files, database connection strings, API keys, and authentication secrets out of GitHub. The root `.gitignore` excludes local environment files, Python environments, frontend dependencies, and build output. Add production environment variables through Vercel project settings.
