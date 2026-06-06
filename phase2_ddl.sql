-- ============================================================
--  CLINIC MANAGEMENT SYSTEM  —  Oracle DDL
--  Phase 2: Tables, Constraints, Sequences, Triggers
-- ============================================================

-- ─────────────────────────────────────────
--  DROP (safe re-run order)
-- ─────────────────────────────────────────
BEGIN
  FOR t IN (
    SELECT table_name FROM user_tables
    WHERE table_name IN (
      'BILLING','PRESCRIPTION_MEDICATION','PRESCRIPTION',
      'MEDICAL_RECORD','APPOINTMENT','STAFF',
      'DOCTOR','DEPARTMENT','PATIENT'
    )
  ) LOOP
    EXECUTE IMMEDIATE 'DROP TABLE ' || t.table_name || ' CASCADE CONSTRAINTS';
  END LOOP;
END;
/

-- ─────────────────────────────────────────
--  SEQUENCES
-- ─────────────────────────────────────────
CREATE SEQUENCE seq_patient       START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;
CREATE SEQUENCE seq_dept          START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;
CREATE SEQUENCE seq_doctor        START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;
CREATE SEQUENCE seq_staff         START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;
CREATE SEQUENCE seq_appointment   START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;
CREATE SEQUENCE seq_medical_record START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;
CREATE SEQUENCE seq_prescription  START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;
CREATE SEQUENCE seq_pmed          START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;
CREATE SEQUENCE seq_billing       START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;

-- ─────────────────────────────────────────
--  PATIENT
-- ─────────────────────────────────────────
CREATE TABLE PATIENT (
  patient_id        NUMBER          DEFAULT seq_patient.NEXTVAL PRIMARY KEY,
  first_name        VARCHAR2(60)    NOT NULL,
  last_name         VARCHAR2(60)    NOT NULL,
  dob               DATE            NOT NULL,
  gender            VARCHAR2(10)    NOT NULL
                      CONSTRAINT chk_patient_gender
                        CHECK (gender IN ('Male','Female','Other')),
  phone             VARCHAR2(15)    NOT NULL
                      CONSTRAINT uq_patient_phone UNIQUE,
  email             VARCHAR2(100)
                      CONSTRAINT uq_patient_email UNIQUE,
  address           VARCHAR2(200),
  registration_date DATE            DEFAULT SYSDATE NOT NULL
);

-- ─────────────────────────────────────────
--  DEPARTMENT  (head_doctor_id added later — circular FK)
-- ─────────────────────────────────────────
CREATE TABLE DEPARTMENT (
  dept_id           NUMBER          DEFAULT seq_dept.NEXTVAL PRIMARY KEY,
  dept_name         VARCHAR2(100)   NOT NULL
                      CONSTRAINT uq_dept_name UNIQUE,
  head_doctor_id    NUMBER          -- FK added after DOCTOR
);

-- ─────────────────────────────────────────
--  DOCTOR
-- ─────────────────────────────────────────
CREATE TABLE DOCTOR (
  doctor_id         NUMBER          DEFAULT seq_doctor.NEXTVAL PRIMARY KEY,
  first_name        VARCHAR2(60)    NOT NULL,
  last_name         VARCHAR2(60)    NOT NULL,
  specialization    VARCHAR2(100)   NOT NULL,
  phone             VARCHAR2(15)    NOT NULL
                      CONSTRAINT uq_doctor_phone UNIQUE,
  email             VARCHAR2(100)
                      CONSTRAINT uq_doctor_email UNIQUE,
  dept_id           NUMBER          NOT NULL,
  CONSTRAINT fk_doctor_dept
    FOREIGN KEY (dept_id) REFERENCES DEPARTMENT (dept_id)
);

-- Now add the circular FK on DEPARTMENT (deferrable to allow inserts)
ALTER TABLE DEPARTMENT
  ADD CONSTRAINT fk_dept_head
    FOREIGN KEY (head_doctor_id) REFERENCES DOCTOR (doctor_id)
    DEFERRABLE INITIALLY DEFERRED;

-- ─────────────────────────────────────────
--  STAFF
-- ─────────────────────────────────────────
CREATE TABLE STAFF (
  staff_id          NUMBER          DEFAULT seq_staff.NEXTVAL PRIMARY KEY,
  first_name        VARCHAR2(60)    NOT NULL,
  last_name         VARCHAR2(60)    NOT NULL,
  role              VARCHAR2(80)    NOT NULL,
  phone             VARCHAR2(15)
                      CONSTRAINT uq_staff_phone UNIQUE,
  dept_id           NUMBER          NOT NULL,
  CONSTRAINT fk_staff_dept
    FOREIGN KEY (dept_id) REFERENCES DEPARTMENT (dept_id)
);

-- ─────────────────────────────────────────
--  APPOINTMENT
-- ─────────────────────────────────────────
CREATE TABLE APPOINTMENT (
  appt_id           NUMBER          DEFAULT seq_appointment.NEXTVAL PRIMARY KEY,
  patient_id        NUMBER          NOT NULL,
  doctor_id         NUMBER          NOT NULL,
  appt_date         DATE            NOT NULL,
  time_slot         VARCHAR2(10)    NOT NULL
                      CONSTRAINT chk_appt_slot
                        CHECK (REGEXP_LIKE(time_slot, '^\d{2}:\d{2}$')),
  status            VARCHAR2(20)    DEFAULT 'Scheduled' NOT NULL
                      CONSTRAINT chk_appt_status
                        CHECK (status IN ('Scheduled','Completed','Cancelled','No-show')),
  -- No two appointments for same doctor can share date+slot
  CONSTRAINT uq_appt_slot
    UNIQUE (doctor_id, appt_date, time_slot),
  CONSTRAINT fk_appt_patient
    FOREIGN KEY (patient_id) REFERENCES PATIENT (patient_id),
  CONSTRAINT fk_appt_doctor
    FOREIGN KEY (doctor_id) REFERENCES DOCTOR (doctor_id)
);

-- ─────────────────────────────────────────
--  MEDICAL RECORD
-- ─────────────────────────────────────────
CREATE TABLE MEDICAL_RECORD (
  record_id         NUMBER          DEFAULT seq_medical_record.NEXTVAL PRIMARY KEY,
  appt_id           NUMBER          NOT NULL
                      CONSTRAINT uq_record_appt UNIQUE,  -- 1-to-1
  symptoms          VARCHAR2(500)   NOT NULL,
  treatment         VARCHAR2(500),
  notes             VARCHAR2(1000),
  CONSTRAINT fk_record_appt
    FOREIGN KEY (appt_id) REFERENCES APPOINTMENT (appt_id)
);

-- ─────────────────────────────────────────
--  PRESCRIPTION
-- ─────────────────────────────────────────
CREATE TABLE PRESCRIPTION (
  prescription_id   NUMBER          DEFAULT seq_prescription.NEXTVAL PRIMARY KEY,
  appt_id           NUMBER          NOT NULL
                      CONSTRAINT uq_presc_appt UNIQUE,   -- 1-to-1 (optional)
  issued_date       DATE            DEFAULT SYSDATE NOT NULL,
  notes             VARCHAR2(500),
  CONSTRAINT fk_presc_appt
    FOREIGN KEY (appt_id) REFERENCES APPOINTMENT (appt_id)
);

-- ─────────────────────────────────────────
--  PRESCRIPTION_MEDICATION
-- ─────────────────────────────────────────
CREATE TABLE PRESCRIPTION_MEDICATION (
  pmed_id           NUMBER          DEFAULT seq_pmed.NEXTVAL PRIMARY KEY,
  prescription_id   NUMBER          NOT NULL,
  drug_name         VARCHAR2(100)   NOT NULL,
  dosage            VARCHAR2(50)    NOT NULL,
  frequency         VARCHAR2(50)    NOT NULL,
  duration          VARCHAR2(50)    NOT NULL,
  CONSTRAINT fk_pmed_prescription
    FOREIGN KEY (prescription_id) REFERENCES PRESCRIPTION (prescription_id)
    ON DELETE CASCADE
);

-- ─────────────────────────────────────────
--  BILLING
-- ─────────────────────────────────────────
CREATE TABLE BILLING (
  bill_id           NUMBER          DEFAULT seq_billing.NEXTVAL PRIMARY KEY,
  appt_id           NUMBER          NOT NULL
                      CONSTRAINT uq_bill_appt UNIQUE,    -- 1-to-1
  amount            NUMBER(10,2)    NOT NULL
                      CONSTRAINT chk_bill_amount CHECK (amount >= 0),
  payment_mode      VARCHAR2(30)
                      CONSTRAINT chk_payment_mode
                        CHECK (payment_mode IN ('Cash','Card','UPI','Insurance','Online',NULL)),
  payment_status    VARCHAR2(20)    DEFAULT 'Pending' NOT NULL
                      CONSTRAINT chk_payment_status
                        CHECK (payment_status IN ('Pending','Paid','Waived','Refunded')),
  bill_date         DATE            DEFAULT SYSDATE NOT NULL,
  CONSTRAINT fk_bill_appt
    FOREIGN KEY (appt_id) REFERENCES APPOINTMENT (appt_id)
);


-- ============================================================
--  TRIGGER 1 — Prevent double-booking (business-rule guard)
--
--  Fires BEFORE INSERT or UPDATE on APPOINTMENT.
--  Raises an error if the doctor already has a non-cancelled
--  appointment at the same date + time_slot.
-- ============================================================
CREATE OR REPLACE TRIGGER trg_prevent_double_booking
  BEFORE INSERT OR UPDATE ON APPOINTMENT
  FOR EACH ROW
DECLARE
  v_count NUMBER;
BEGIN
  SELECT COUNT(*)
    INTO v_count
    FROM APPOINTMENT
   WHERE doctor_id  = :NEW.doctor_id
     AND appt_date  = :NEW.appt_date
     AND time_slot  = :NEW.time_slot
     AND status    <> 'Cancelled'
     AND appt_id   <> NVL(:NEW.appt_id, -1);  -- exclude self on UPDATE

  IF v_count > 0 THEN
    RAISE_APPLICATION_ERROR(
      -20001,
      'Double-booking prevented: Doctor ' || :NEW.doctor_id ||
      ' already has an appointment on ' ||
      TO_CHAR(:NEW.appt_date, 'YYYY-MM-DD') ||
      ' at slot ' || :NEW.time_slot || '.'
    );
  END IF;
END trg_prevent_double_booking;
/


-- ============================================================
--  TRIGGER 2 — Auto-create billing record when appointment
--              status is set to 'Completed'
--
--  Fires AFTER UPDATE of status on APPOINTMENT.
--  Inserts a Pending billing row (amount 0 as placeholder)
--  only if one does not already exist for that appointment.
-- ============================================================
CREATE OR REPLACE TRIGGER trg_auto_create_billing
  AFTER UPDATE OF status ON APPOINTMENT
  FOR EACH ROW
DECLARE
  v_exists NUMBER;
BEGIN
  IF :NEW.status = 'Completed' AND :OLD.status <> 'Completed' THEN
    SELECT COUNT(*) INTO v_exists
      FROM BILLING
     WHERE appt_id = :NEW.appt_id;

    IF v_exists = 0 THEN
      INSERT INTO BILLING (appt_id, amount, payment_status, bill_date)
      VALUES (:NEW.appt_id, 0, 'Pending', SYSDATE);
    END IF;
  END IF;
END trg_auto_create_billing;
/


-- ============================================================
--  TRIGGER 3 — Auto-update appointment status to 'Completed'
--              when a medical record is inserted
-- ============================================================
CREATE OR REPLACE TRIGGER trg_record_completes_appointment
  AFTER INSERT ON MEDICAL_RECORD
  FOR EACH ROW
BEGIN
  UPDATE APPOINTMENT
     SET status = 'Completed'
   WHERE appt_id = :NEW.appt_id
     AND status  = 'Scheduled';
END trg_record_completes_appointment;
/


-- ============================================================
--  SAMPLE SEED DATA
-- ============================================================
SET CONSTRAINTS ALL DEFERRED;

-- Departments (head set after doctors inserted)
INSERT INTO DEPARTMENT (dept_id, dept_name)
VALUES (seq_dept.NEXTVAL, 'General Medicine');
INSERT INTO DEPARTMENT (dept_id, dept_name)
VALUES (seq_dept.NEXTVAL, 'Cardiology');
INSERT INTO DEPARTMENT (dept_id, dept_name)
VALUES (seq_dept.NEXTVAL, 'Pediatrics');

-- Doctors
INSERT INTO DOCTOR (doctor_id, first_name, last_name, specialization, phone, email, dept_id)
VALUES (seq_doctor.NEXTVAL, 'Ananya', 'Sharma', 'General Physician', '9000000001', 'ananya@clinic.in', 1);
INSERT INTO DOCTOR (doctor_id, first_name, last_name, specialization, phone, email, dept_id)
VALUES (seq_doctor.NEXTVAL, 'Rajesh', 'Patel',  'Cardiologist',      '9000000002', 'rajesh@clinic.in', 2);
INSERT INTO DOCTOR (doctor_id, first_name, last_name, specialization, phone, email, dept_id)
VALUES (seq_doctor.NEXTVAL, 'Meera',  'Iyer',   'Pediatrician',      '9000000003', 'meera@clinic.in',  3);

-- Set head doctors
UPDATE DEPARTMENT SET head_doctor_id = 1 WHERE dept_id = 1;
UPDATE DEPARTMENT SET head_doctor_id = 2 WHERE dept_id = 2;
UPDATE DEPARTMENT SET head_doctor_id = 3 WHERE dept_id = 3;

COMMIT;

-- Patients
INSERT INTO PATIENT (first_name, last_name, dob, gender, phone, email)
VALUES ('Rahul', 'Verma', DATE '1990-03-15', 'Male', '9111111111', 'rahul@example.com');
INSERT INTO PATIENT (first_name, last_name, dob, gender, phone, email)
VALUES ('Priya', 'Singh', DATE '1985-07-22', 'Female', '9222222222', 'priya@example.com');
INSERT INTO PATIENT (first_name, last_name, dob, gender, phone, email)
VALUES ('Arun',  'Kumar', DATE '2010-11-05', 'Male', '9333333333', NULL);

-- Appointments
INSERT INTO APPOINTMENT (patient_id, doctor_id, appt_date, time_slot, status)
VALUES (1, 1, SYSDATE, '09:00', 'Scheduled');
INSERT INTO APPOINTMENT (patient_id, doctor_id, appt_date, time_slot, status)
VALUES (2, 2, SYSDATE, '10:30', 'Scheduled');

COMMIT;
