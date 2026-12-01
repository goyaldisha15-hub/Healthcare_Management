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

```text
dbms_capstone/
│
├── backend/
│   ├── indexes.js
│   └── seed.js
│
├── frontend/
│   └── src/
│       └── App.jsx
│
├── package.json
└── README.md
```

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

```bash
npm run dev
```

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
