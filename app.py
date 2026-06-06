"""
Clinic Management System — Python Flask Backend
Phase 3: REST API

Install:  pip install flask oracledb python-dotenv flask-cors
Run:      python app.py
Env file: .env  →  DB_USER, DB_PASSWORD, DB_DSN
"""

import os
from datetime import date, datetime
from functools import wraps

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
import oracledb

load_dotenv()

app = Flask(__name__)
CORS(app)

# ─── Oracle connection pool ───────────────────────────────────
pool = oracledb.create_pool(
    user=os.getenv("DB_USER", "clinic"),
    password=os.getenv("DB_PASSWORD", "clinic123"),
    dsn=os.getenv("DB_DSN", "localhost/XEPDB1"),
    min=2, max=10, increment=1
)


def get_conn():
    return pool.acquire()


def row_to_dict(cursor, row):
    """Convert a cursor row to a dict using column names."""
    return {col[0].lower(): val for col, val in zip(cursor.description, row)}


def rows_to_list(cursor):
    return [row_to_dict(cursor, r) for r in cursor.fetchall()]


def handle_errors(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        try:
            return f(*args, **kwargs)
        except oracledb.DatabaseError as e:
            (error,) = e.args
            msg = error.message.strip()
            # Surface custom trigger errors cleanly
            if "ORA-20001" in msg:
                return jsonify({"error": msg.split("ORA-20001:")[1].strip()}), 409
            return jsonify({"error": msg}), 500
        except Exception as e:
            return jsonify({"error": str(e)}), 500
    return wrapper


# ═══════════════════════════════════════════════════════════════
#  PATIENTS
# ═══════════════════════════════════════════════════════════════

@app.route("/api/patients", methods=["GET"])
@handle_errors
def list_patients():
    """List all patients (optional ?search=name)."""
    search = request.args.get("search", "").strip()
    with get_conn() as conn:
        cur = conn.cursor()
        if search:
            cur.execute(
                "SELECT * FROM PATIENT "
                "WHERE LOWER(first_name||' '||last_name) LIKE :q "
                "ORDER BY registration_date DESC",
                q=f"%{search.lower()}%"
            )
        else:
            cur.execute("SELECT * FROM PATIENT ORDER BY registration_date DESC")
        return jsonify(rows_to_list(cur))


@app.route("/api/patients/<int:pid>", methods=["GET"])
@handle_errors
def get_patient(pid):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM PATIENT WHERE patient_id = :id", id=pid)
        row = cur.fetchone()
        if not row:
            return jsonify({"error": "Patient not found"}), 404
        return jsonify(row_to_dict(cur, row))


@app.route("/api/patients", methods=["POST"])
@handle_errors
def register_patient():
    """
    POST /api/patients
    {
      "first_name", "last_name", "dob" (YYYY-MM-DD),
      "gender", "phone", "email" (opt), "address" (opt)
    }
    """
    data = request.get_json(force=True)
    required = ["first_name", "last_name", "dob", "gender", "phone"]
    missing = [f for f in required if not data.get(f)]
    if missing:
        return jsonify({"error": f"Missing fields: {', '.join(missing)}"}), 400

    dob = datetime.strptime(data["dob"], "%Y-%m-%d").date()

    with get_conn() as conn:
        cur = conn.cursor()
        out_id = cur.var(oracledb.NUMBER)
        cur.execute(
            """
            INSERT INTO PATIENT
              (first_name, last_name, dob, gender, phone, email, address)
            VALUES
              (:fn, :ln, :dob, :gender, :phone, :email, :addr)
            RETURNING patient_id INTO :oid
            """,
            fn=data["first_name"], ln=data["last_name"],
            dob=dob, gender=data["gender"], phone=data["phone"],
            email=data.get("email"), addr=data.get("address"),
            oid=out_id
        )
        conn.commit()
        return jsonify({"patient_id": int(out_id.getvalue()[0]),
                        "message": "Patient registered successfully"}), 201


@app.route("/api/patients/<int:pid>", methods=["PUT"])
@handle_errors
def update_patient(pid):
    data = request.get_json(force=True)
    updatable = ["first_name", "last_name", "phone", "email", "address"]
    fields = {k: v for k, v in data.items() if k in updatable}
    if not fields:
        return jsonify({"error": "Nothing to update"}), 400

    set_clause = ", ".join(f"{k} = :{k}" for k in fields)
    with get_conn() as conn:
        cur = conn.cursor()
        fields["pid"] = pid
        cur.execute(f"UPDATE PATIENT SET {set_clause} WHERE patient_id = :pid", **fields)
        if cur.rowcount == 0:
            return jsonify({"error": "Patient not found"}), 404
        conn.commit()
    return jsonify({"message": "Patient updated"})


# ═══════════════════════════════════════════════════════════════
#  DOCTORS
# ═══════════════════════════════════════════════════════════════

@app.route("/api/doctors", methods=["GET"])
@handle_errors
def list_doctors():
    dept_id = request.args.get("dept_id")
    with get_conn() as conn:
        cur = conn.cursor()
        if dept_id:
            cur.execute(
                "SELECT d.*, dep.dept_name FROM DOCTOR d "
                "JOIN DEPARTMENT dep ON d.dept_id = dep.dept_id "
                "WHERE d.dept_id = :did ORDER BY d.last_name",
                did=dept_id
            )
        else:
            cur.execute(
                "SELECT d.*, dep.dept_name FROM DOCTOR d "
                "JOIN DEPARTMENT dep ON d.dept_id = dep.dept_id "
                "ORDER BY d.last_name"
            )
        return jsonify(rows_to_list(cur))


# ═══════════════════════════════════════════════════════════════
#  DEPARTMENTS
# ═══════════════════════════════════════════════════════════════

@app.route("/api/departments", methods=["GET"])
@handle_errors
def list_departments():
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            "SELECT d.dept_id, d.dept_name, d.head_doctor_id, "
            "       doc.first_name || ' ' || doc.last_name AS head_name "
            "FROM DEPARTMENT d "
            "LEFT JOIN DOCTOR doc ON d.head_doctor_id = doc.doctor_id "
            "ORDER BY d.dept_name"
        )
        return jsonify(rows_to_list(cur))


# ═══════════════════════════════════════════════════════════════
#  APPOINTMENTS
# ═══════════════════════════════════════════════════════════════

@app.route("/api/appointments", methods=["GET"])
@handle_errors
def list_appointments():
    """Optional filters: ?patient_id=&doctor_id=&date=YYYY-MM-DD&status="""
    params = {}
    clauses = []

    for col in ["patient_id", "doctor_id", "status"]:
        val = request.args.get(col)
        if val:
            clauses.append(f"a.{col} = :{col}")
            params[col] = val

    date_str = request.args.get("date")
    if date_str:
        clauses.append("TRUNC(a.appt_date) = :appt_date")
        params["appt_date"] = datetime.strptime(date_str, "%Y-%m-%d").date()

    where = ("WHERE " + " AND ".join(clauses)) if clauses else ""
    sql = f"""
        SELECT a.appt_id, a.appt_date, a.time_slot, a.status,
               p.patient_id, p.first_name || ' ' || p.last_name AS patient_name,
               d.doctor_id, d.first_name || ' ' || d.last_name  AS doctor_name,
               dep.dept_name
          FROM APPOINTMENT a
          JOIN PATIENT    p   ON a.patient_id = p.patient_id
          JOIN DOCTOR     d   ON a.doctor_id  = d.doctor_id
          JOIN DEPARTMENT dep ON d.dept_id    = dep.dept_id
         {where}
         ORDER BY a.appt_date DESC, a.time_slot
    """
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(sql, **params)
        return jsonify(rows_to_list(cur))


@app.route("/api/appointments", methods=["POST"])
@handle_errors
def book_appointment():
    """
    POST /api/appointments
    { "patient_id", "doctor_id", "appt_date" (YYYY-MM-DD), "time_slot" (HH:MM) }
    """
    data = request.get_json(force=True)
    required = ["patient_id", "doctor_id", "appt_date", "time_slot"]
    missing = [f for f in required if not data.get(f)]
    if missing:
        return jsonify({"error": f"Missing: {', '.join(missing)}"}), 400

    appt_date = datetime.strptime(data["appt_date"], "%Y-%m-%d").date()

    with get_conn() as conn:
        cur = conn.cursor()
        out_id = cur.var(oracledb.NUMBER)
        cur.execute(
            """
            INSERT INTO APPOINTMENT (patient_id, doctor_id, appt_date, time_slot)
            VALUES (:pid, :did, :dt, :slot)
            RETURNING appt_id INTO :oid
            """,
            pid=data["patient_id"], did=data["doctor_id"],
            dt=appt_date, slot=data["time_slot"],
            oid=out_id
        )
        conn.commit()
        return jsonify({"appt_id": int(out_id.getvalue()[0]),
                        "message": "Appointment booked"}), 201


@app.route("/api/appointments/<int:aid>", methods=["PATCH"])
@handle_errors
def update_appointment_status(aid):
    """PATCH /api/appointments/<id>  { "status": "Completed" }"""
    data = request.get_json(force=True)
    status = data.get("status")
    valid = ("Scheduled", "Completed", "Cancelled", "No-show")
    if status not in valid:
        return jsonify({"error": f"status must be one of {valid}"}), 400
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            "UPDATE APPOINTMENT SET status = :s WHERE appt_id = :id",
            s=status, id=aid
        )
        if cur.rowcount == 0:
            return jsonify({"error": "Appointment not found"}), 404
        conn.commit()
    return jsonify({"message": f"Status updated to {status}"})


@app.route("/api/appointments/available-slots", methods=["GET"])
@handle_errors
def available_slots():
    """GET /api/appointments/available-slots?doctor_id=&date=YYYY-MM-DD"""
    doctor_id = request.args.get("doctor_id")
    date_str  = request.args.get("date")
    if not doctor_id or not date_str:
        return jsonify({"error": "doctor_id and date required"}), 400

    all_slots = [f"{h:02d}:{m:02d}" for h in range(9, 18) for m in (0, 30)]
    appt_date = datetime.strptime(date_str, "%Y-%m-%d").date()

    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            "SELECT time_slot FROM APPOINTMENT "
            "WHERE doctor_id = :did AND TRUNC(appt_date) = :dt AND status <> 'Cancelled'",
            did=doctor_id, dt=appt_date
        )
        booked = {r[0] for r in cur.fetchall()}

    available = [s for s in all_slots if s not in booked]
    return jsonify({"available_slots": available})


# ═══════════════════════════════════════════════════════════════
#  MEDICAL RECORDS
# ═══════════════════════════════════════════════════════════════

@app.route("/api/medical-records", methods=["POST"])
@handle_errors
def create_medical_record():
    """
    POST /api/medical-records
    { "appt_id", "symptoms", "treatment" (opt), "notes" (opt) }
    Trigger trg_record_completes_appointment fires → sets appt Completed
    """
    data = request.get_json(force=True)
    if not data.get("appt_id") or not data.get("symptoms"):
        return jsonify({"error": "appt_id and symptoms required"}), 400
    with get_conn() as conn:
        cur = conn.cursor()
        out_id = cur.var(oracledb.NUMBER)
        cur.execute(
            """
            INSERT INTO MEDICAL_RECORD (appt_id, symptoms, treatment, notes)
            VALUES (:aid, :sym, :trt, :nts)
            RETURNING record_id INTO :oid
            """,
            aid=data["appt_id"], sym=data["symptoms"],
            trt=data.get("treatment"), nts=data.get("notes"),
            oid=out_id
        )
        conn.commit()
        return jsonify({"record_id": int(out_id.getvalue()[0]),
                        "message": "Medical record created; appointment marked Completed"}), 201


@app.route("/api/medical-records/<int:pid>/patient", methods=["GET"])
@handle_errors
def patient_medical_history(pid):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            """
            SELECT mr.record_id, mr.symptoms, mr.treatment, mr.notes,
                   a.appt_date, a.time_slot,
                   d.first_name || ' ' || d.last_name AS doctor_name,
                   dep.dept_name
              FROM MEDICAL_RECORD mr
              JOIN APPOINTMENT a ON mr.appt_id = a.appt_id
              JOIN DOCTOR      d ON a.doctor_id = d.doctor_id
              JOIN DEPARTMENT dep ON d.dept_id  = dep.dept_id
             WHERE a.patient_id = :pid
             ORDER BY a.appt_date DESC
            """,
            pid=pid
        )
        return jsonify(rows_to_list(cur))


# ═══════════════════════════════════════════════════════════════
#  PRESCRIPTIONS
# ═══════════════════════════════════════════════════════════════

@app.route("/api/prescriptions", methods=["POST"])
@handle_errors
def create_prescription():
    """
    POST /api/prescriptions
    {
      "appt_id",
      "notes": "...",
      "medications": [
        { "drug_name", "dosage", "frequency", "duration" }, ...
      ]
    }
    """
    data = request.get_json(force=True)
    if not data.get("appt_id"):
        return jsonify({"error": "appt_id required"}), 400
    meds = data.get("medications", [])
    if not meds:
        return jsonify({"error": "At least one medication required"}), 400
    for m in meds:
        for field in ["drug_name", "dosage", "frequency", "duration"]:
            if not m.get(field):
                return jsonify({"error": f"medication.{field} required"}), 400

    with get_conn() as conn:
        cur = conn.cursor()
        out_id = cur.var(oracledb.NUMBER)
        cur.execute(
            """
            INSERT INTO PRESCRIPTION (appt_id, notes)
            VALUES (:aid, :nts)
            RETURNING prescription_id INTO :oid
            """,
            aid=data["appt_id"], nts=data.get("notes"), oid=out_id
        )
        presc_id = int(out_id.getvalue()[0])

        cur.executemany(
            """
            INSERT INTO PRESCRIPTION_MEDICATION
              (prescription_id, drug_name, dosage, frequency, duration)
            VALUES (:pid, :dn, :dos, :frq, :dur)
            """,
            [
                dict(pid=presc_id,
                     dn=m["drug_name"], dos=m["dosage"],
                     frq=m["frequency"], dur=m["duration"])
                for m in meds
            ]
        )
        conn.commit()
        return jsonify({"prescription_id": presc_id,
                        "medications_added": len(meds),
                        "message": "Prescription created"}), 201


@app.route("/api/prescriptions/<int:appt_id>/appointment", methods=["GET"])
@handle_errors
def get_prescription_by_appointment(appt_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            "SELECT * FROM PRESCRIPTION WHERE appt_id = :aid", aid=appt_id
        )
        presc = cur.fetchone()
        if not presc:
            return jsonify({"error": "No prescription for this appointment"}), 404
        presc_dict = row_to_dict(cur, presc)

        cur.execute(
            "SELECT * FROM PRESCRIPTION_MEDICATION WHERE prescription_id = :pid",
            pid=presc_dict["prescription_id"]
        )
        presc_dict["medications"] = rows_to_list(cur)
        return jsonify(presc_dict)


# ═══════════════════════════════════════════════════════════════
#  BILLING
# ═══════════════════════════════════════════════════════════════

@app.route("/api/billing/<int:appt_id>/appointment", methods=["GET"])
@handle_errors
def get_bill(appt_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            """
            SELECT b.*, p.first_name || ' ' || p.last_name AS patient_name,
                   d.first_name || ' ' || d.last_name AS doctor_name
              FROM BILLING b
              JOIN APPOINTMENT a ON b.appt_id = a.appt_id
              JOIN PATIENT     p ON a.patient_id = p.patient_id
              JOIN DOCTOR      d ON a.doctor_id  = d.doctor_id
             WHERE b.appt_id = :aid
            """,
            aid=appt_id
        )
        row = cur.fetchone()
        if not row:
            return jsonify({"error": "No bill found for this appointment"}), 404
        return jsonify(row_to_dict(cur, row))


@app.route("/api/billing/<int:bill_id>", methods=["PATCH"])
@handle_errors
def update_billing(bill_id):
    """PATCH /api/billing/<id>  { "amount", "payment_mode", "payment_status" }"""
    data = request.get_json(force=True)
    updatable = ["amount", "payment_mode", "payment_status"]
    fields = {k: v for k, v in data.items() if k in updatable}
    if not fields:
        return jsonify({"error": "Nothing to update"}), 400
    set_clause = ", ".join(f"{k} = :{k}" for k in fields)
    with get_conn() as conn:
        cur = conn.cursor()
        fields["bid"] = bill_id
        cur.execute(
            f"UPDATE BILLING SET {set_clause} WHERE bill_id = :bid", **fields
        )
        if cur.rowcount == 0:
            return jsonify({"error": "Bill not found"}), 404
        conn.commit()
    return jsonify({"message": "Billing updated"})


@app.route("/api/billing/report", methods=["GET"])
@handle_errors
def billing_report():
    """
    Billing report with optional date range.
    ?from=YYYY-MM-DD&to=YYYY-MM-DD
    Returns aggregate stats + detailed rows.
    """
    from_str = request.args.get("from")
    to_str   = request.args.get("to")
    params   = {}
    clauses  = []

    if from_str:
        clauses.append("b.bill_date >= :from_date")
        params["from_date"] = datetime.strptime(from_str, "%Y-%m-%d").date()
    if to_str:
        clauses.append("b.bill_date <= :to_date")
        params["to_date"] = datetime.strptime(to_str, "%Y-%m-%d").date()

    where = ("WHERE " + " AND ".join(clauses)) if clauses else ""

    with get_conn() as conn:
        cur = conn.cursor()

        # Aggregate summary
        cur.execute(
            f"""
            SELECT
              COUNT(*)                                       AS total_bills,
              NVL(SUM(amount), 0)                           AS total_amount,
              NVL(SUM(CASE WHEN payment_status='Paid'
                           THEN amount END), 0)             AS collected,
              NVL(SUM(CASE WHEN payment_status='Pending'
                           THEN amount END), 0)             AS outstanding,
              COUNT(CASE WHEN payment_status='Paid'    THEN 1 END) AS paid_count,
              COUNT(CASE WHEN payment_status='Pending' THEN 1 END) AS pending_count,
              COUNT(CASE WHEN payment_status='Waived'  THEN 1 END) AS waived_count
            FROM BILLING b
            {where}
            """,
            **params
        )
        summary = row_to_dict(cur, cur.fetchone())

        # By payment mode
        cur.execute(
            f"""
            SELECT NVL(payment_mode,'Not set') AS payment_mode,
                   COUNT(*) AS count,
                   NVL(SUM(amount),0) AS total
              FROM BILLING b
             {where}
             GROUP BY payment_mode
             ORDER BY total DESC
            """,
            **params
        )
        by_mode = rows_to_list(cur)

        # By department
        cur.execute(
            f"""
            SELECT dep.dept_name,
                   COUNT(*) AS bill_count,
                   NVL(SUM(b.amount),0) AS total,
                   NVL(SUM(CASE WHEN b.payment_status='Paid' THEN b.amount END),0) AS collected
              FROM BILLING b
              JOIN APPOINTMENT a  ON b.appt_id = a.appt_id
              JOIN DOCTOR      d  ON a.doctor_id = d.doctor_id
              JOIN DEPARTMENT  dep ON d.dept_id = dep.dept_id
             {where}
             GROUP BY dep.dept_name
             ORDER BY total DESC
            """,
            **params
        )
        by_dept = rows_to_list(cur)

        # Detailed rows (most recent 100)
        cur.execute(
            f"""
            SELECT b.bill_id, b.bill_date, b.amount, b.payment_mode, b.payment_status,
                   p.first_name || ' ' || p.last_name AS patient_name,
                   d.first_name || ' ' || d.last_name AS doctor_name,
                   dep.dept_name
              FROM BILLING b
              JOIN APPOINTMENT a   ON b.appt_id    = a.appt_id
              JOIN PATIENT     p   ON a.patient_id = p.patient_id
              JOIN DOCTOR      d   ON a.doctor_id  = d.doctor_id
              JOIN DEPARTMENT  dep ON d.dept_id    = dep.dept_id
             {where}
             ORDER BY b.bill_date DESC
             FETCH FIRST 100 ROWS ONLY
            """,
            **params
        )
        details = rows_to_list(cur)

    return jsonify({
        "summary":  summary,
        "by_mode":  by_mode,
        "by_dept":  by_dept,
        "details":  details
    })


# ═══════════════════════════════════════════════════════════════
#  HEALTH CHECK
# ═══════════════════════════════════════════════════════════════

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "timestamp": datetime.utcnow().isoformat()})


if __name__ == "__main__":
    app.run(debug=True, port=5000)
