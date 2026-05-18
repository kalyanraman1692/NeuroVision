"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Calendar, Plus, Clock, FileText, CheckCircle2, XCircle, AlertCircle, Loader2 } from "lucide-react";
import { api } from "@/lib/api";

interface Appointment {
  id: string;
  appointment_date: string;
  appointment_type: "scan_review" | "consultation" | "surgery_planning" | "follow_up" | "rescan";
  notes: string | null;
  status: "scheduled" | "completed" | "cancelled" | "no_show";
}

export default function AppointmentsTab({ patientId }: { patientId: string }) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form State
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [type, setType] = useState("consultation");
  const [notes, setNotes] = useState("");

  const fetchAppointments = async () => {
    try {
      const res = await api.get(`/patients/${patientId}/appointments`);
      setAppointments(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, [patientId]);

  const [scheduleError, setScheduleError] = useState<string | null>(null);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date || !time) return;
    setSaving(true);
    setScheduleError(null);
    
    // Combine date and time into ISO string
    const dt = new Date(`${date}T${time}:00`).toISOString();

    try {
      await api.post(`/patients/${patientId}/appointments`, {
        appointment_date: dt,
        appointment_type: type,
        notes: notes || undefined
      });
      setDate("");
      setTime("");
      setNotes("");
      fetchAppointments();
    } catch (err: any) {
      const msg = err?.response?.data?.detail || err?.message || "Failed to schedule appointment";
      setScheduleError(typeof msg === "string" ? msg : JSON.stringify(msg));
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      await api.patch(`/patients/${patientId}/appointments/${id}?status=${newStatus}`);
      fetchAppointments();
    } catch (err) {
      console.error(err);
    }
  };

  const TYPE_LABELS: Record<string, string> = {
    scan_review: "Scan Review",
    consultation: "Consultation",
    surgery_planning: "Surgery Planning",
    follow_up: "Follow Up",
    rescan: "Rescan Required"
  };

  const STATUS_COLORS: Record<string, string> = {
    scheduled: "text-blue-400 bg-blue-500/10 border-blue-500/30",
    completed: "text-green-400 bg-green-500/10 border-green-500/30",
    cancelled: "text-white/40 bg-white/5 border-white/10",
    no_show: "text-red-400 bg-red-500/10 border-red-500/30",
  };

  const upcoming = appointments.filter(a => a.status === "scheduled");
  const past = appointments.filter(a => a.status !== "scheduled");

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      
      {/* Left Column: Schedule Form */}
      <div className="md:col-span-1 space-y-6">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <h3 className="text-sm font-bold text-white/40 uppercase tracking-wider mb-4 flex items-center gap-2">
            <Calendar className="w-4 h-4" /> Schedule Follow-up
          </h3>
          <form onSubmit={handleSchedule} className="space-y-4">
            <div>
              <label className="block text-xs text-white/50 mb-1">Date</label>
              <input type="date" required value={date} onChange={e => setDate(e.target.value)} className="w-full bg-black/50 border border-white/10 rounded-lg p-2 text-sm focus:border-cyan-500 outline-none [color-scheme:dark]" />
            </div>
            <div>
              <label className="block text-xs text-white/50 mb-1">Time</label>
              <input type="time" required value={time} onChange={e => setTime(e.target.value)} className="w-full bg-black/50 border border-white/10 rounded-lg p-2 text-sm focus:border-cyan-500 outline-none [color-scheme:dark]" />
            </div>
            <div>
              <label className="block text-xs text-white/50 mb-1">Type</label>
              <select value={type} onChange={e => setType(e.target.value)} className="w-full bg-black/50 border border-white/10 rounded-lg p-2 text-sm focus:border-cyan-500 outline-none">
                {Object.entries(TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-white/50 mb-1">Notes</label>
              <textarea value={notes} onChange={e => setNotes(e.target.value)} className="w-full bg-black/50 border border-white/10 rounded-lg p-2 text-sm focus:border-cyan-500 outline-none resize-none" rows={2} />
            </div>
            <button type="submit" disabled={saving} className="w-full bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-black font-bold py-2 rounded-lg flex items-center justify-center gap-2 transition-colors">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Plus className="w-4 h-4" /> Schedule</>}
            </button>
            {scheduleError && (
              <div className="mt-2 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-xs">
                {scheduleError}
              </div>
            )}
          </form>
        </div>
      </div>

      {/* Right Column: Appointment Lists */}
      <div className="md:col-span-2 space-y-6">
        {loading ? (
          <div className="flex justify-center p-8"><Loader2 className="w-6 h-6 animate-spin text-cyan-400" /></div>
        ) : (
          <>
            <div>
              <h3 className="text-sm font-bold text-white/40 uppercase tracking-wider mb-4 flex items-center gap-2">
                <Clock className="w-4 h-4" /> Upcoming Appointments
              </h3>
              <div className="space-y-3">
                {upcoming.length === 0 && <div className="bg-white/5 border border-white/10 border-dashed rounded-xl p-6 text-center text-white/40 text-sm">No upcoming appointments.</div>}
                {upcoming.map(appt => (
                  <div key={appt.id} className="bg-white/5 border border-white/10 rounded-xl p-5 flex justify-between items-center">
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <span className="font-bold text-lg text-white">{new Date(appt.appointment_date).toLocaleDateString()}</span>
                        <span className="text-cyan-400 font-bold bg-cyan-500/10 px-2 py-0.5 rounded text-sm">{new Date(appt.appointment_date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                      </div>
                      <p className="font-medium text-white/80 flex items-center gap-2">
                        {TYPE_LABELS[appt.appointment_type]}
                      </p>
                      {appt.notes && <p className="text-xs text-white/50 mt-2 bg-black/30 p-2 rounded border border-white/5">{appt.notes}</p>}
                    </div>
                    <div className="flex flex-col gap-2">
                      <button onClick={() => handleUpdateStatus(appt.id, "completed")} className="px-3 py-1.5 bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-colors"><CheckCircle2 className="w-3 h-3" /> Mark Completed</button>
                      <button onClick={() => handleUpdateStatus(appt.id, "cancelled")} className="px-3 py-1.5 bg-white/5 text-white/50 border border-white/10 hover:bg-white/10 hover:text-white/80 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-colors"><XCircle className="w-3 h-3" /> Cancel</button>
                      <button onClick={() => handleUpdateStatus(appt.id, "no_show")} className="px-3 py-1.5 bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-colors"><AlertCircle className="w-3 h-3" /> No Show</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {past.length > 0 && (
              <div className="opacity-70">
                <h3 className="text-sm font-bold text-white/40 uppercase tracking-wider mb-4 flex items-center gap-2">
                  <FileText className="w-4 h-4" /> Past Appointments
                </h3>
                <div className="space-y-3">
                  {past.map(appt => (
                    <div key={appt.id} className="bg-black/50 border border-white/10 rounded-xl p-4 flex justify-between items-center">
                      <div>
                        <span className="font-bold text-white/80">{new Date(appt.appointment_date).toLocaleDateString()}</span>
                        <p className="text-xs text-white/50 mt-0.5">{TYPE_LABELS[appt.appointment_type]}</p>
                      </div>
                      <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase border ${STATUS_COLORS[appt.status]}`}>
                        {appt.status.replace("_", " ")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
