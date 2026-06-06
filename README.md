# Clinic Management System — Setup Guide

## Project structure
```
clinic/
├── phase2_ddl.sql          ← Oracle DDL + triggers + seed data
├── backend/
│   ├── app.py              ← Flask REST API
│   ├── requirements.txt
│   └── .env.example        ← Copy to .env and fill in credentials
└── frontend/
    └── src/
        └── App.jsx         ← React SPA (single-file component)
```

---

## Phase 2 — Oracle setup

1. Open SQL*Plus or SQL Developer connected to your Oracle XE instance.
2. Run the DDL script:
   ```sql
   @phase2_ddl.sql
   ```
3. The script:
   - Drops existing tables (safe re-run)
   - Creates all 9 tables with constraints
   - Creates 3 sequences (one per table)
   - Creates 3 triggers (double-booking guard, auto-billing, auto-complete)
   - Inserts seed data (3 departments, 3 doctors, 3 patients, 2 appointments)

### Triggers summary
| Trigger | Table | Event | Rule |
|---------|-------|-------|------|
| `trg_prevent_double_booking` | APPOINTMENT | BEFORE INSERT/UPDATE | Raises ORA-20001 if doctor already booked at same date+slot |
| `trg_auto_create_billing` | APPOINTMENT | AFTER UPDATE of status | Inserts a Pending billing row when status → Completed |
| `trg_record_completes_appointment` | MEDICAL_RECORD | AFTER INSERT | Sets appointment status → Completed on new medical record |

---

## Phase 3 — Python backend

### Prerequisites
- Python 3.10+
- Oracle Instant Client installed (required by `oracledb` in thick mode — or use thin mode which needs no client)

### Setup
```bash
cd backend
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your Oracle credentials
python app.py
# API now running at http://localhost:5000
```

### API endpoints
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/patients | List all patients |
| POST | /api/patients | Register patient |
| GET | /api/patients/:id | Get patient |
| PUT | /api/patients/:id | Update patient |
| GET | /api/doctors | List doctors |
| GET | /api/departments | List departments |
| GET | /api/appointments | List appointments (filterable) |
| POST | /api/appointments | Book appointment |
| PATCH | /api/appointments/:id | Update status |
| GET | /api/appointments/available-slots | Get free slots for doctor+date |
| POST | /api/medical-records | Create medical record |
| GET | /api/medical-records/:pid/patient | Patient history |
| POST | /api/prescriptions | Create prescription + medications |
| GET | /api/prescriptions/:appt_id/appointment | Get prescription |
| GET | /api/billing/:appt_id/appointment | Get bill for appointment |
| PATCH | /api/billing/:id | Update bill |
| GET | /api/billing/report | Full billing report (filterable) |

---

## Phase 4 — React frontend

### Prerequisites
- Node.js 18+

### Setup
```bash
# Create Vite project with React
npm create vite@latest clinic-frontend -- --template react
cd clinic-frontend

# Replace src/App.jsx with the provided App.jsx
# Delete src/App.css and src/index.css if not needed

npm install
npm run dev
# Frontend at http://localhost:5173
```

### Features
- **Dashboard** — KPI cards (patients, appointments, revenue, outstanding), upcoming appointments table, bar charts (revenue by department, bills by payment mode)
- **Patients** — registration form, searchable patient table
- **Appointments** — booking form with real-time available-slot fetching, filterable table, cancel action
- **Prescriptions** — prescription form with dynamic medication rows
- **Billing** — date-range report, department/mode charts, inline bill editing

### CORS
The backend has CORS enabled for all origins (`flask-cors`). In production, restrict to your frontend origin:
```python
CORS(app, origins=["https://your-frontend.com"])
```

---

## Environment variables (.env)
```
DB_USER=clinic
DB_PASSWORD=yourpassword
DB_DSN=localhost/XEPDB1
FLASK_ENV=development
```

For Oracle Cloud or a remote server, set DSN to the full Easy Connect string:
```
DB_DSN=myhost.example.com:1521/MYDB
```
