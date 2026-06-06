import { useState, useEffect, useCallback } from "react";

// ─── Config ───────────────────────────────────────────────────
const API = "http://localhost:5000/api";

// ─── Helpers ──────────────────────────────────────────────────
async function apiFetch(path, opts = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

function fmt(val) {
  if (val === null || val === undefined) return "—";
  if (typeof val === "number") return val.toLocaleString("en-IN");
  if (typeof val === "string" && val.match(/^\d{4}-\d{2}-\d{2}/))
    return new Date(val).toLocaleDateString("en-IN");
  return val;
}

// ─── Simple bar chart (pure SVG, no lib) ──────────────────────
function BarChart({ data, labelKey, valueKey, title, color = "#7F77DD" }) {
  if (!data?.length) return <p style={{ color: "var(--color-text-secondary)", fontSize: 14 }}>No data</p>;
  const max = Math.max(...data.map(d => Number(d[valueKey]))) || 1;
  const W = 520, H = 180, pad = { l: 130, r: 20, t: 24, b: 40 };
  const barW = Math.min(36, (W - pad.l - pad.r) / data.length - 8);
  const gap = (W - pad.l - pad.r) / data.length;

  return (
    <div>
      {title && <p style={{ fontWeight: 500, marginBottom: 8, fontSize: 14 }}>{title}</p>}
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ overflow: "visible" }}>
        {/* y-axis */}
        <line x1={pad.l} y1={pad.t} x2={pad.l} y2={H - pad.b} stroke="var(--color-border-secondary)" strokeWidth={0.5} />
        {/* bars */}
        {data.map((d, i) => {
          const bH = ((Number(d[valueKey]) / max) * (H - pad.t - pad.b)) || 2;
          const x = pad.l + i * gap + (gap - barW) / 2;
          const y = H - pad.b - bH;
          return (
            <g key={i}>
              <rect x={x} y={y} width={barW} height={bH} rx={3} fill={color} opacity={0.85} />
              <text x={x + barW / 2} y={H - pad.b + 14} textAnchor="middle" fontSize={11}
                fill="var(--color-text-secondary)"
                style={{ fontFamily: "var(--font-sans)" }}>
                {String(d[labelKey]).slice(0, 10)}
              </text>
              <text x={x + barW / 2} y={y - 4} textAnchor="middle" fontSize={11}
                fill="var(--color-text-primary)"
                style={{ fontFamily: "var(--font-sans)" }}>
                {Number(d[valueKey]).toLocaleString("en-IN")}
              </text>
            </g>
          );
        })}
        {/* baseline */}
        <line x1={pad.l} y1={H - pad.b} x2={W - pad.r} y2={H - pad.b} stroke="var(--color-border-secondary)" strokeWidth={0.5} />
      </svg>
    </div>
  );
}

// ─── Toast ─────────────────────────────────────────────────────
function Toast({ toasts }) {
  return (
    <div style={{ position: "fixed", bottom: 24, right: 24, zIndex: 1000, display: "flex", flexDirection: "column", gap: 8 }}>
      {toasts.map(t => (
        <div key={t.id} style={{
          padding: "10px 16px", borderRadius: 8, fontSize: 14,
          background: t.type === "error" ? "var(--color-background-danger)" : "var(--color-background-success)",
          color: t.type === "error" ? "var(--color-text-danger)" : "var(--color-text-success)",
          border: `1px solid ${t.type === "error" ? "var(--color-border-danger)" : "var(--color-border-success)"}`,
          maxWidth: 320,
        }}>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

function useToast() {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((msg, type = "success") => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  }, []);
  return [toasts, push];
}

// ─── Shared UI ─────────────────────────────────────────────────
const Input = ({ label, ...props }) => (
  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
    <span style={{ fontWeight: 500, color: "var(--color-text-secondary)" }}>{label}</span>
    <input {...props} style={{
      padding: "8px 12px", borderRadius: 8, fontSize: 14,
      border: "1px solid var(--color-border-secondary)",
      background: "var(--color-background-secondary)",
      color: "var(--color-text-primary)", outline: "none",
      width: "100%", boxSizing: "border-box", ...props.style
    }} />
  </label>
);

const Select = ({ label, children, ...props }) => (
  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
    <span style={{ fontWeight: 500, color: "var(--color-text-secondary)" }}>{label}</span>
    <select {...props} style={{
      padding: "8px 12px", borderRadius: 8, fontSize: 14,
      border: "1px solid var(--color-border-secondary)",
      background: "var(--color-background-secondary)",
      color: "var(--color-text-primary)", outline: "none",
      width: "100%", boxSizing: "border-box", ...props.style
    }}>
      {children}
    </select>
  </label>
);

const Btn = ({ children, variant = "primary", ...props }) => {
  const styles = {
    primary: { background: "#7F77DD", color: "#fff" },
    secondary: { background: "var(--color-background-secondary)", color: "var(--color-text-primary)", border: "1px solid var(--color-border-secondary)" },
    danger: { background: "var(--color-background-danger)", color: "var(--color-text-danger)", border: "1px solid var(--color-border-danger)" },
  };
  return (
    <button {...props} style={{
      padding: "9px 18px", borderRadius: 8, fontSize: 14,
      fontWeight: 500, cursor: "pointer", border: "none",
      fontFamily: "var(--font-sans)", transition: "opacity .15s",
      ...styles[variant], ...props.style
    }}
      onMouseEnter={e => e.currentTarget.style.opacity = "0.85"}
      onMouseLeave={e => e.currentTarget.style.opacity = "1"}>
      {children}
    </button>
  );
};

const Card = ({ children, style }) => (
  <div style={{
    background: "var(--color-background-secondary)",
    border: "1px solid var(--color-border-tertiary)",
    borderRadius: 12, padding: 20, ...style
  }}>
    {children}
  </div>
);

const Grid = ({ cols = 2, children }) => (
  <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 16 }}>
    {children}
  </div>
);

const SectionTitle = ({ children }) => (
  <h2 style={{ fontSize: 18, fontWeight: 500, margin: "0 0 16px", color: "var(--color-text-primary)" }}>
    {children}
  </h2>
);

const Badge = ({ status }) => {
  const map = {
    Scheduled: ["#E6F1FB", "#0C447C"],
    Completed: ["#EAF3DE", "#27500A"],
    Cancelled: ["#FCEBEB", "#791F1F"],
    "No-show":  ["#FAEEDA", "#633806"],
    Pending:    ["#FAEEDA", "#633806"],
    Paid:       ["#EAF3DE", "#27500A"],
    Waived:     ["#F1EFE8", "#444441"],
    Refunded:   ["#EEEDFE", "#3C3489"],
  };
  const [bg, fg] = map[status] || ["#F1EFE8", "#444441"];
  return (
    <span style={{
      padding: "2px 10px", borderRadius: 20, fontSize: 12, fontWeight: 500,
      background: bg, color: fg
    }}>{status}</span>
  );
};

function Table({ columns, rows, emptyMsg = "No records found." }) {
  if (!rows?.length) return (
    <p style={{ color: "var(--color-text-secondary)", fontSize: 14, padding: "16px 0" }}>{emptyMsg}</p>
  );
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr>
            {columns.map(c => (
              <th key={c.key} style={{
                padding: "10px 12px", textAlign: "left", fontWeight: 500,
                borderBottom: "1px solid var(--color-border-secondary)",
                color: "var(--color-text-secondary)", whiteSpace: "nowrap"
              }}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} style={{ borderBottom: "1px solid var(--color-border-tertiary)" }}
              onMouseEnter={e => e.currentTarget.style.background = "var(--color-background-tertiary)"}
              onMouseLeave={e => e.currentTarget.style.background = ""}>
              {columns.map(c => (
                <td key={c.key} style={{ padding: "10px 12px", color: "var(--color-text-primary)" }}>
                  {c.render ? c.render(row[c.key], row) : fmt(row[c.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  PAGES
// ─────────────────────────────────────────────────────────────

// ── Dashboard ─────────────────────────────────────────────────
function Dashboard() {
  const [stats, setStats] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [billing, setBilling] = useState(null);

  useEffect(() => {
    Promise.all([
      apiFetch("/appointments?status=Scheduled"),
      apiFetch("/billing/report"),
      apiFetch("/patients"),
    ]).then(([appts, bill, pts]) => {
      setAppointments(appts.slice(0, 8));
      setBilling(bill);
      setStats({ patients: pts.length, appointments: appts.length });
    }).catch(() => {});
  }, []);

  const kpi = [
    { label: "Total patients", value: stats?.patients ?? "—", color: "#7F77DD" },
    { label: "Scheduled today", value: stats?.appointments ?? "—", color: "#0F6E56" },
    { label: "Revenue collected", value: billing ? `₹${Number(billing.summary.collected).toLocaleString("en-IN")}` : "—", color: "#185FA5" },
    { label: "Pending amount", value: billing ? `₹${Number(billing.summary.outstanding).toLocaleString("en-IN")}` : "—", color: "#854F0B" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <SectionTitle>Dashboard</SectionTitle>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
        {kpi.map(k => (
          <Card key={k.label}>
            <p style={{ fontSize: 12, color: "var(--color-text-secondary)", margin: "0 0 6px" }}>{k.label}</p>
            <p style={{ fontSize: 26, fontWeight: 500, color: k.color, margin: 0 }}>{k.value}</p>
          </Card>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <Card>
          <p style={{ fontWeight: 500, marginBottom: 12, fontSize: 14 }}>Upcoming appointments</p>
          <Table
            columns={[
              { key: "patient_name", label: "Patient" },
              { key: "doctor_name", label: "Doctor" },
              { key: "appt_date", label: "Date" },
              { key: "time_slot", label: "Slot" },
              { key: "status", label: "Status", render: v => <Badge status={v} /> },
            ]}
            rows={appointments}
          />
        </Card>
        <Card>
          <BarChart
            data={billing?.by_dept}
            labelKey="dept_name"
            valueKey="total"
            title="Revenue by department (₹)"
            color="#7F77DD"
          />
          <div style={{ height: 16 }} />
          <BarChart
            data={billing?.by_mode}
            labelKey="payment_mode"
            valueKey="count"
            title="Bills by payment mode"
            color="#1D9E75"
          />
        </Card>
      </div>
    </div>
  );
}

// ── Patients ──────────────────────────────────────────────────
function Patients({ toast }) {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({ first_name: "", last_name: "", dob: "", gender: "Male", phone: "", email: "", address: "" });
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    apiFetch(`/patients${search ? `?search=${encodeURIComponent(search)}` : ""}`)
      .then(setPatients).catch(() => {});
  }, [search]);

  useEffect(() => { load(); }, [load]);

  const submit = async () => {
    if (!form.first_name || !form.last_name || !form.dob || !form.phone) {
      toast("Fill in all required fields", "error"); return;
    }
    setLoading(true);
    try {
      await apiFetch("/patients", { method: "POST", body: JSON.stringify(form) });
      toast("Patient registered!");
      setForm({ first_name: "", last_name: "", dob: "", gender: "Male", phone: "", email: "", address: "" });
      setShowForm(false);
      load();
    } catch (e) { toast(e.message, "error"); }
    finally { setLoading(false); }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <SectionTitle>Patients</SectionTitle>
        <Btn onClick={() => setShowForm(v => !v)}>{showForm ? "Cancel" : "+ Register patient"}</Btn>
      </div>

      {showForm && (
        <Card>
          <p style={{ fontWeight: 500, marginBottom: 16 }}>New patient registration</p>
          <Grid cols={2}>
            <Input label="First name *" value={form.first_name} onChange={e => setForm({ ...form, first_name: e.target.value })} />
            <Input label="Last name *" value={form.last_name} onChange={e => setForm({ ...form, last_name: e.target.value })} />
            <Input label="Date of birth *" type="date" value={form.dob} onChange={e => setForm({ ...form, dob: e.target.value })} />
            <Select label="Gender *" value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })}>
              <option>Male</option><option>Female</option><option>Other</option>
            </Select>
            <Input label="Phone *" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="10-digit mobile" />
            <Input label="Email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
          </Grid>
          <Input label="Address" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} style={{ marginTop: 16 }} />
          <Btn onClick={submit} style={{ marginTop: 16 }} disabled={loading}>
            {loading ? "Saving…" : "Register"}
          </Btn>
        </Card>
      )}

      <Card>
        <Input label="" placeholder="Search by name…" value={search}
          onChange={e => setSearch(e.target.value)} style={{ marginBottom: 12 }} />
        <Table
          columns={[
            { key: "patient_id", label: "ID" },
            { key: "first_name", label: "First name" },
            { key: "last_name", label: "Last name" },
            { key: "dob", label: "DOB" },
            { key: "gender", label: "Gender" },
            { key: "phone", label: "Phone" },
            { key: "email", label: "Email" },
            { key: "registration_date", label: "Registered" },
          ]}
          rows={patients}
        />
      </Card>
    </div>
  );
}

// ── Appointments ──────────────────────────────────────────────
function Appointments({ toast }) {
  const [appts, setAppts] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [slots, setSlots] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState("");
  const [form, setForm] = useState({ patient_id: "", doctor_id: "", appt_date: "", time_slot: "" });

  const loadAppts = useCallback(() => {
    apiFetch(`/appointments${filterStatus ? `?status=${filterStatus}` : ""}`)
      .then(setAppts).catch(() => {});
  }, [filterStatus]);

  useEffect(() => { loadAppts(); }, [loadAppts]);

  useEffect(() => {
    apiFetch("/doctors").then(setDoctors).catch(() => {});
    apiFetch("/patients").then(setPatients).catch(() => {});
  }, []);

  useEffect(() => {
    if (form.doctor_id && form.appt_date) {
      apiFetch(`/appointments/available-slots?doctor_id=${form.doctor_id}&date=${form.appt_date}`)
        .then(d => setSlots(d.available_slots))
        .catch(() => setSlots([]));
    }
  }, [form.doctor_id, form.appt_date]);

  const submit = async () => {
    if (!form.patient_id || !form.doctor_id || !form.appt_date || !form.time_slot) {
      toast("All fields required", "error"); return;
    }
    setLoading(true);
    try {
      await apiFetch("/appointments", { method: "POST", body: JSON.stringify(form) });
      toast("Appointment booked!");
      setForm({ patient_id: "", doctor_id: "", appt_date: "", time_slot: "" });
      setShowForm(false);
      loadAppts();
    } catch (e) { toast(e.message, "error"); }
    finally { setLoading(false); }
  };

  const cancel = async (id) => {
    try {
      await apiFetch(`/appointments/${id}`, { method: "PATCH", body: JSON.stringify({ status: "Cancelled" }) });
      toast("Appointment cancelled");
      loadAppts();
    } catch (e) { toast(e.message, "error"); }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <SectionTitle>Appointments</SectionTitle>
        <Btn onClick={() => setShowForm(v => !v)}>{showForm ? "Cancel" : "+ Book appointment"}</Btn>
      </div>

      {showForm && (
        <Card>
          <p style={{ fontWeight: 500, marginBottom: 16 }}>Book new appointment</p>
          <Grid cols={2}>
            <Select label="Patient *" value={form.patient_id}
              onChange={e => setForm({ ...form, patient_id: e.target.value })}>
              <option value="">— select patient —</option>
              {patients.map(p => (
                <option key={p.patient_id} value={p.patient_id}>
                  {p.first_name} {p.last_name} (#{p.patient_id})
                </option>
              ))}
            </Select>
            <Select label="Doctor *" value={form.doctor_id}
              onChange={e => setForm({ ...form, doctor_id: e.target.value })}>
              <option value="">— select doctor —</option>
              {doctors.map(d => (
                <option key={d.doctor_id} value={d.doctor_id}>
                  Dr. {d.first_name} {d.last_name} — {d.specialization}
                </option>
              ))}
            </Select>
            <Input label="Date *" type="date" value={form.appt_date}
              onChange={e => setForm({ ...form, appt_date: e.target.value })} />
            <Select label="Time slot *" value={form.time_slot}
              onChange={e => setForm({ ...form, time_slot: e.target.value })}
              disabled={!slots.length}>
              <option value="">— pick date & doctor first —</option>
              {slots.map(s => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Grid>
          <Btn onClick={submit} style={{ marginTop: 16 }} disabled={loading}>
            {loading ? "Booking…" : "Book appointment"}
          </Btn>
        </Card>
      )}

      <Card>
        <div style={{ marginBottom: 12 }}>
          <Select label="" value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ width: 200 }}>
            <option value="">All statuses</option>
            <option>Scheduled</option><option>Completed</option>
            <option>Cancelled</option><option>No-show</option>
          </Select>
        </div>
        <Table
          columns={[
            { key: "appt_id", label: "ID" },
            { key: "appt_date", label: "Date" },
            { key: "time_slot", label: "Slot" },
            { key: "patient_name", label: "Patient" },
            { key: "doctor_name", label: "Doctor" },
            { key: "dept_name", label: "Department" },
            { key: "status", label: "Status", render: v => <Badge status={v} /> },
            {
              key: "appt_id", label: "Action",
              render: (id, row) => row.status === "Scheduled"
                ? <Btn variant="danger" style={{ padding: "4px 12px", fontSize: 12 }}
                  onClick={() => cancel(id)}>Cancel</Btn>
                : null
            },
          ]}
          rows={appts}
        />
      </Card>
    </div>
  );
}

// ── Prescriptions ─────────────────────────────────────────────
function Prescriptions({ toast }) {
  const [appts, setAppts] = useState([]);
  const [form, setForm] = useState({ appt_id: "", notes: "" });
  const [meds, setMeds] = useState([{ drug_name: "", dosage: "", frequency: "", duration: "" }]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiFetch("/appointments?status=Completed")
      .then(a => setAppts(a.filter(x => x.status === "Completed")))
      .catch(() => {});
  }, []);

  const updateMed = (i, field, val) =>
    setMeds(ms => ms.map((m, idx) => idx === i ? { ...m, [field]: val } : m));
  const addMed = () => setMeds(ms => [...ms, { drug_name: "", dosage: "", frequency: "", duration: "" }]);
  const removeMed = (i) => setMeds(ms => ms.filter((_, idx) => idx !== i));

  const submit = async () => {
    if (!form.appt_id) { toast("Select an appointment", "error"); return; }
    for (const m of meds) {
      if (!m.drug_name || !m.dosage || !m.frequency || !m.duration) {
        toast("Fill all medication fields", "error"); return;
      }
    }
    setLoading(true);
    try {
      await apiFetch("/prescriptions", {
        method: "POST",
        body: JSON.stringify({ ...form, medications: meds })
      });
      toast("Prescription created!");
      setForm({ appt_id: "", notes: "" });
      setMeds([{ drug_name: "", dosage: "", frequency: "", duration: "" }]);
    } catch (e) { toast(e.message, "error"); }
    finally { setLoading(false); }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <SectionTitle>Create prescription</SectionTitle>
      <Card>
        <Grid cols={2}>
          <Select label="Completed appointment *" value={form.appt_id}
            onChange={e => setForm({ ...form, appt_id: e.target.value })}>
            <option value="">— select appointment —</option>
            {appts.map(a => (
              <option key={a.appt_id} value={a.appt_id}>
                #{a.appt_id} — {a.patient_name} with {a.doctor_name} ({fmt(a.appt_date)})
              </option>
            ))}
          </Select>
          <Input label="Notes" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
        </Grid>

        <div style={{ marginTop: 20, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <p style={{ fontWeight: 500, fontSize: 14, margin: 0 }}>Medications</p>
          <Btn variant="secondary" style={{ padding: "6px 14px", fontSize: 13 }} onClick={addMed}>+ Add medication</Btn>
        </div>

        {meds.map((m, i) => (
          <div key={i} style={{
            display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr auto",
            gap: 12, marginTop: 12, alignItems: "end"
          }}>
            <Input label={i === 0 ? "Drug name *" : ""} value={m.drug_name}
              onChange={e => updateMed(i, "drug_name", e.target.value)} placeholder="e.g. Paracetamol 500mg" />
            <Input label={i === 0 ? "Dosage *" : ""} value={m.dosage}
              onChange={e => updateMed(i, "dosage", e.target.value)} placeholder="e.g. 1 tablet" />
            <Input label={i === 0 ? "Frequency *" : ""} value={m.frequency}
              onChange={e => updateMed(i, "frequency", e.target.value)} placeholder="e.g. Twice daily" />
            <Input label={i === 0 ? "Duration *" : ""} value={m.duration}
              onChange={e => updateMed(i, "duration", e.target.value)} placeholder="e.g. 5 days" />
            {meds.length > 1 && (
              <Btn variant="danger" style={{ padding: "8px 12px" }} onClick={() => removeMed(i)}>✕</Btn>
            )}
          </div>
        ))}

        <Btn onClick={submit} style={{ marginTop: 20 }} disabled={loading}>
          {loading ? "Saving…" : "Save prescription"}
        </Btn>
      </Card>
    </div>
  );
}

// ── Billing ───────────────────────────────────────────────────
function Billing({ toast }) {
  const [report, setReport] = useState(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [editBill, setEditBill] = useState(null);

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    apiFetch(`/billing/report?${params}`).then(setReport).catch(() => {});
  }, [from, to]);

  useEffect(() => { load(); }, [load]);

  const saveBill = async () => {
    if (!editBill) return;
    try {
      await apiFetch(`/billing/${editBill.bill_id}`, {
        method: "PATCH",
        body: JSON.stringify({
          amount: editBill.amount,
          payment_mode: editBill.payment_mode,
          payment_status: editBill.payment_status
        })
      });
      toast("Bill updated!");
      setEditBill(null);
      load();
    } catch (e) { toast(e.message, "error"); }
  };

  const s = report?.summary;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <SectionTitle>Billing report</SectionTitle>

      <Card>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
          <Input label="From" type="date" value={from} onChange={e => setFrom(e.target.value)} style={{ width: 160 }} />
          <Input label="To" type="date" value={to} onChange={e => setTo(e.target.value)} style={{ width: 160 }} />
          <Btn onClick={load} style={{ marginBottom: 1 }}>Apply filter</Btn>
          <Btn variant="secondary" onClick={() => { setFrom(""); setTo(""); }} style={{ marginBottom: 1 }}>Clear</Btn>
        </div>
      </Card>

      {s && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
          {[
            { label: "Total billed", value: `₹${Number(s.total_amount).toLocaleString("en-IN")}` },
            { label: "Collected", value: `₹${Number(s.collected).toLocaleString("en-IN")}`, color: "#27500A" },
            { label: "Outstanding", value: `₹${Number(s.outstanding).toLocaleString("en-IN")}`, color: "#633806" },
            { label: "Total bills", value: s.total_bills },
          ].map(k => (
            <Card key={k.label}>
              <p style={{ fontSize: 12, color: "var(--color-text-secondary)", margin: "0 0 6px" }}>{k.label}</p>
              <p style={{ fontSize: 22, fontWeight: 500, color: k.color || "var(--color-text-primary)", margin: 0 }}>{k.value}</p>
            </Card>
          ))}
        </div>
      )}

      {report && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <Card>
            <BarChart data={report.by_dept} labelKey="dept_name" valueKey="collected"
              title="Revenue collected by department (₹)" color="#7F77DD" />
          </Card>
          <Card>
            <BarChart data={report.by_mode} labelKey="payment_mode" valueKey="total"
              title="Revenue by payment mode (₹)" color="#1D9E75" />
          </Card>
        </div>
      )}

      <Card>
        <p style={{ fontWeight: 500, marginBottom: 12, fontSize: 14 }}>Bill details (latest 100)</p>
        <Table
          columns={[
            { key: "bill_id", label: "ID" },
            { key: "bill_date", label: "Date" },
            { key: "patient_name", label: "Patient" },
            { key: "doctor_name", label: "Doctor" },
            { key: "dept_name", label: "Department" },
            { key: "amount", label: "Amount (₹)", render: v => `₹${Number(v).toLocaleString("en-IN")}` },
            { key: "payment_mode", label: "Mode" },
            { key: "payment_status", label: "Status", render: v => <Badge status={v} /> },
            {
              key: "bill_id", label: "Edit",
              render: (_, row) => (
                <Btn variant="secondary" style={{ padding: "4px 12px", fontSize: 12 }}
                  onClick={() => setEditBill({ ...row })}>Edit</Btn>
              )
            },
          ]}
          rows={report?.details}
        />
      </Card>

      {/* Edit bill modal */}
      {editBill && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)",
          display: "flex", alignItems: "center", justifyContent: "center", zIndex: 500
        }}>
          <Card style={{ width: 400, maxWidth: "90vw" }}>
            <p style={{ fontWeight: 500, marginBottom: 16 }}>Edit bill #{editBill.bill_id}</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <Input label="Amount (₹)" type="number" value={editBill.amount}
                onChange={e => setEditBill({ ...editBill, amount: e.target.value })} />
              <Select label="Payment mode" value={editBill.payment_mode || ""}
                onChange={e => setEditBill({ ...editBill, payment_mode: e.target.value })}>
                <option value="">— select —</option>
                <option>Cash</option><option>Card</option><option>UPI</option>
                <option>Insurance</option><option>Online</option>
              </Select>
              <Select label="Payment status" value={editBill.payment_status}
                onChange={e => setEditBill({ ...editBill, payment_status: e.target.value })}>
                <option>Pending</option><option>Paid</option>
                <option>Waived</option><option>Refunded</option>
              </Select>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
              <Btn onClick={saveBill}>Save</Btn>
              <Btn variant="secondary" onClick={() => setEditBill(null)}>Cancel</Btn>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  ROOT APP
// ─────────────────────────────────────────────────────────────
const NAV = [
  { id: "dashboard", label: "Dashboard" },
  { id: "patients", label: "Patients" },
  { id: "appointments", label: "Appointments" },
  { id: "prescriptions", label: "Prescriptions" },
  { id: "billing", label: "Billing" },
];

export default function App() {
  const [page, setPage] = useState("dashboard");
  const [toasts, toast] = useToast();

  const pages = {
    dashboard: <Dashboard />,
    patients: <Patients toast={toast} />,
    appointments: <Appointments toast={toast} />,
    prescriptions: <Prescriptions toast={toast} />,
    billing: <Billing toast={toast} />,
  };

  return (
    <div style={{ display: "flex", minHeight: "100vh", fontFamily: "var(--font-sans)" }}>
      {/* Sidebar */}
      <div style={{
        width: 220, flexShrink: 0,
        background: "var(--color-background-secondary)",
        borderRight: "1px solid var(--color-border-tertiary)",
        padding: "24px 0"
      }}>
        <div style={{ padding: "0 20px 24px" }}>
          <p style={{ fontSize: 16, fontWeight: 500, margin: 0, color: "var(--color-text-primary)" }}>
            Clinic Manager
          </p>
          <p style={{ fontSize: 12, color: "var(--color-text-secondary)", margin: "2px 0 0" }}>
            Management system
          </p>
        </div>
        {NAV.map(n => (
          <button key={n.id} onClick={() => setPage(n.id)}
            style={{
              display: "block", width: "100%", padding: "10px 20px",
              textAlign: "left", border: "none", cursor: "pointer",
              fontFamily: "var(--font-sans)", fontSize: 14, fontWeight: page === n.id ? 500 : 400,
              background: page === n.id ? "var(--color-background-info)" : "transparent",
              color: page === n.id ? "var(--color-text-info)" : "var(--color-text-secondary)",
              borderLeft: page === n.id ? "3px solid var(--color-text-info)" : "3px solid transparent",
              transition: "all .15s"
            }}>
            {n.label}
          </button>
        ))}
      </div>

      {/* Main */}
      <div style={{ flex: 1, padding: 28, overflowY: "auto", background: "var(--color-background-primary)" }}>
        {pages[page]}
      </div>

      <Toast toasts={toasts} />
    </div>
  );
}
