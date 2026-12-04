# MediTrack – Healthcare Management System

MongoDB-based DBMS capstone project.

## Stack
- React 18 + Vite
- Node.js + Express
- MongoDB using the official MongoDB Node.js driver
- Authentication with signed tokens and salted password hashing

## Requirements
- Node.js 20+
- MongoDB Community Server running locally, or a MongoDB Atlas URI

## Install and run (Windows PowerShell)

Open PowerShell in the extracted `MediTrack` folder.

### 1. Install all dependencies
```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` if needed:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017
MONGO_DB=healthcare_db
JWT_SECRET=put-a-long-random-secret-here
```

### 2. Seed demo data
From the `backend` folder:
```powershell
npm run seed
```
Warning: the seed script resets/recreates the configured database. Do not run it on data you need to keep.

### 3. Start backend
Still in `backend`:
```powershell
npm start
```

### 4. Install and start frontend
Open a second PowerShell window:
```powershell
cd path\to\MediTrack\frontend
npm install
npm run dev
```
Open the local URL printed by Vite (usually `http://localhost:5173`).

## Demo logins
| Role | Username | Password |
|---|---|---|
| Admin | admin | admin123 |
| Doctor | doctor | doctor123 |
| Reception | reception | reception123 |
| Billing | billing | billing123 |

Change demo passwords and JWT secret before any deployment.

## Health endpoint
`GET http://localhost:5000/api/health`

## Notes
- SQL/MySQL setup scripts and SQL credentials have been removed; MongoDB is the only configured database.
- This is an academic demonstration. Do not enter real patient data.
