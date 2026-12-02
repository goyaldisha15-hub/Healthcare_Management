# Medical Management System

A DBMS Capstone Project designed to manage healthcare operations digitally, including patient appointments, medical consultations, diagnoses, diagnostic tests, prescriptions, and medicine inventory.

## Features

- **Appointment Management:** Book and manage patient appointments.
- **Consultation:** Manage doctor consultations and patient visits.
- **Diagnosis Management:** Record and maintain patient diagnoses.
- **Medicine Management:** View and manage medicines and stock.
- **Restocking:** Admin-controlled medicine restocking.
- **Diagnostic Tests:** Create test orders and manage test results.
- **Prescription Management:** Generate and manage patient prescriptions.
- **Role-Based Access:** Restrict selected operations based on user roles.

## Project Structure
=======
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
>>>>>>> c4b65f5 (readme)

```text
dbms_capstone/
│
├── backend/
<<<<<<< HEAD
│   ├── indexes.js
│   └── seed.js
│
├── frontend/
│   └── src/
│       └── App.jsx
│
=======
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
├── sql/
├── report/
├── setup_db.ps1
>>>>>>> c4b65f5 (readme)
├── package.json
└── README.md
```

<<<<<<< HEAD
## Technologies Used

- React.js
- JavaScript
- Vite
- Backend API
- Database Management System

## Installation and Setup

### 1. Clone the Repository

```bash
git clone <repository-url>
cd dbms_capstone
```

### 2. Install Frontend Dependencies

```bash
cd frontend
npm install
```

### 3. Configure Environment Variables

Create a `.env` file inside the frontend directory:

```env
VITE_API_URL=http://localhost:5000
```

Replace the URL with your deployed backend URL when using the deployed application.

### 4. Run the Frontend
=======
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
>>>>>>> c4b65f5 (readme)

```bash
npm run dev
```

<<<<<<< HEAD
### 5. Backend Setup

Navigate to the backend directory, install its dependencies, and configure the required database connection and environment variables before starting the backend.

## Database

The project uses database-driven operations for managing:

- Patient medical history
- Test orders and results
- Prescriptions and prescription items
- Medicine inventory

## Project Objective

The objective of this project is to demonstrate the practical application of Database Management System concepts through a healthcare management application. It aims to simplify medical workflows, organize healthcare records, and manage medicine inventory efficiently.

## Contributors

DBMS Capstone Project
=======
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