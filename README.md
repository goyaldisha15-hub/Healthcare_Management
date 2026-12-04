# MediTrack – Healthcare Management System 🏥

## About the Project

MediTrack is a web-based Healthcare Management System developed as a DBMS Capstone Project. It helps hospitals manage their daily operations digitally through a centralized platform.

The system simplifies patient registration, doctor management, appointment scheduling, medical records, medicine inventory, diagnostic tests, billing, and payments.

## 🚀 Key Features

- **Dashboard:** Displays hospital statistics, appointments, revenue, and reports.
- **Patient Management:** Add, update, and manage patient information.
- **Doctor Management:** Maintain doctor details and department information.
- **Appointment Management:** Schedule and manage patient appointments.
- **Medical Records:** Maintain diagnoses, prescriptions, and test results.
- **Medicine Management:** Track medicine inventory and stock.
- **Billing & Payments:** Manage bills, payments, and outstanding amounts.
- **Reports:** Generate department-wise and revenue reports.
- **Role-Based Access:** Separate access for Admin, Doctor, Reception, and Billing staff.

## 🛠️ Tech Stack

- **Frontend:** React.js, Vite, CSS
- **Backend:** Node.js, Express.js
- **Database:** MongoDB
- **Authentication:** JWT
- **Tools:** VS Code, Git, GitHub

## 📁 Project Structure

```text
dbms_capstone/
│
├── backend/
│   ├── server.js
│   ├── seed.js
│   ├── indexes.js
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   └── package.json
│
├── package.json
└── README.md
```

## ⚙️ Installation & Setup

**1. Clone the repository**

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd dbms_capstone
```

**2. Install backend dependencies**

```bash
cd backend
npm install
```

**3. Configure environment variables**

Create a `.env` file inside the backend folder:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017
MONGO_DB=healthcare_db
JWT_SECRET=your_secret_key
```

**4. Initialize the database**

```bash
npm run seed
```

**5. Start the backend**

```bash
npm run dev
```

**6. Start the frontend**

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL provided by Vite (usually `http://localhost:5173`).

## 🔐 Security

- Password hashing using scrypt.
- JWT-based authentication.
- Role-based authorization.
- Input validation.
- Database indexes for data consistency.

## 🎯 Project Objective

The main objective of MediTrack is to digitize hospital management operations, reduce manual work, improve data organization, and provide an efficient healthcare management solution.

## 👩‍💻 Project Information

**Project Name:** MediTrack – Healthcare Management System

**Project Type:** DBMS Capstone Project

**Domain:** Database Management System
