"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { api } from "@/lib/api";
import AppLayout from "@/components/AppLayout";
import { 
  Calendar, Brain, ArrowLeft, Activity, User, Phone,
  Droplet, AlertTriangle, FileText, HeartPulse, Building2,
  ShieldCheck, Loader2
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import ScansTab from "@/components/patients/ScansTab";
import NotesTab from "@/components/patients/NotesTab";
import AppointmentsTab from "@/components/patients/AppointmentsTab";
import DocumentsTab from "@/components/patients/DocumentsTab";
import AnalyticsTab from "@/components/patients/AnalyticsTab";
import CommunicationTab from "@/components/patients/CommunicationTab";

interface Patient {
  id: string;
  patient_number: string | null;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: string;
  medical_history: string | null;
  blood_group: string | null;
  allergies: string[] | null;
  comorbidities: string[] | null;
  emergency_contact_name: string | null;
  emergency_contact_relationship: string | null;
  emergency_contact_phone: string | null;
  referring_doctor_name: string | null;
  referring_doctor_contact: string | null;
  insurance_provider: string | null;
  insurance_policy_number: string | null;
  insurance_coverage_type: string | null;
  status: string;
  next_scan_due: string | null;
  photo_url: string | null;
}

type Tab = "overview" | "scans" | "notes" | "appointments" | "documents" | "analytics" | "export";

export default function PatientProfilePage() {
  const { id } = useParams();
  const router = useRouter();
  const { t } = useTranslation();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("overview");

  useEffect(() => {
    async function loadData() {
      try {
        const patientRes = await api.get(`/patients/${id}`);
        setPatient(patientRes.data);
      } catch (err) {
        console.error("Failed to load patient data", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [id]);

  if (loading) {
    return (
      <AppLayout>
        <div className="min-h-[50vh] flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-cyan-500 animate-spin" />
        </div>
      </AppLayout>
    );
  }

  if (!patient) {
    return (
      <AppLayout>
        <div className="text-center text-white/50 mt-20">Patient not found</div>
      </AppLayout>
    );
  }

  const TABS: { id: Tab; label: string }[] = [
    { id: "overview", label: t("Overview") },
    { id: "scans", label: t("Scans") },
    { id: "notes", label: t("Clinical Notes") },
    { id: "appointments", label: t("Appointments") },
    { id: "documents", label: t("Documents") },
    { id: "analytics", label: t("Analytics") },
    { id: "export", label: t("Export & Share") }
  ];

  const STATUS_COLORS: Record<string, string> = {
    active: "bg-green-500/20 text-green-400 border-green-500/30",
    under_treatment: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    in_remission: "bg-purple-500/20 text-purple-400 border-purple-500/30",
    discharged: "bg-white/10 text-white/60 border-white/20",
    lost_to_follow_up: "bg-red-500/20 text-red-400 border-red-500/30"
  };

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <button onClick={() => router.back()} className="flex items-center text-cyan-400 hover:text-cyan-300 transition-colors text-sm font-medium">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Patient List
        </button>

        {/* Header Profile Card */}
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 opacity-5 text-cyan-400 pointer-events-none">
            <Activity className="w-48 h-48" />
          </div>

          <div className="flex flex-col md:flex-row gap-6 items-start relative z-10">
            {/* Photo */}
            <div className="w-24 h-24 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center shrink-0 overflow-hidden relative group">
              {patient.photo_url ? (
                <img src={patient.photo_url} alt="Patient" className="w-full h-full object-cover" />
              ) : (
                <User className="w-10 h-10 text-white/20" />
              )}
              {/* Photo Upload Overlay (Placeholder for future hookup) */}
              <label className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity">
                <span className="text-xs text-white">Upload</span>
                <input type="file" accept="image/*" className="hidden" />
              </label>
            </div>

            {/* Core Info */}
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold font-syne">{patient.first_name} {patient.last_name}</h1>
                <span className={`px-2 py-0.5 text-xs font-bold uppercase rounded border ${STATUS_COLORS[patient.status] || STATUS_COLORS.active}`}>
                  {patient.status.replace("_", " ")}
                </span>
                {patient.patient_number && (
                  <span className="px-2 py-0.5 bg-white/5 text-white/50 text-xs font-mono rounded border border-white/10">
                    {patient.patient_number}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-4 text-sm text-white/60">
                <span className="flex items-center gap-1"><Calendar className="w-4 h-4" /> {patient.date_of_birth}</span>
                <span className="flex items-center gap-1"><User className="w-4 h-4" /> {patient.gender}</span>
                {patient.blood_group && (
                  <span className="flex items-center gap-1 text-red-400 font-bold"><Droplet className="w-4 h-4" /> {patient.blood_group}</span>
                )}
              </div>

              {/* Allergies Warning Badge */}
              {patient.allergies && patient.allergies.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {patient.allergies.map(allergy => (
                    <span key={allergy} className="inline-flex items-center gap-1 px-2 py-1 bg-red-500/20 text-red-400 border border-red-500/50 rounded-md text-xs font-bold uppercase tracking-wider">
                      <AlertTriangle className="w-3 h-3" /> ALLERGY: {allergy}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex overflow-x-auto border-b border-white/10 hide-scrollbar">
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-6 py-3 text-sm font-medium transition-colors whitespace-nowrap border-b-2 ${
                activeTab === tab.id ? "border-cyan-400 text-cyan-400" : "border-transparent text-white/50 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="py-4">
          <AnimatePresence mode="wait">
            {activeTab === "overview" && (
              <motion.div key="overview" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Left Column: Clinical Info */}
                  <div className="space-y-6">
                    {/* Medical History */}
                    <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                      <h3 className="text-sm font-bold text-white/40 uppercase tracking-wider mb-3 flex items-center gap-2">
                        <FileText className="w-4 h-4" /> Medical History
                      </h3>
                      {patient.medical_history ? (
                        <p className="text-white/80 text-sm leading-relaxed whitespace-pre-wrap">{patient.medical_history}</p>
                      ) : (
                        <p className="text-white/30 text-sm italic">No history recorded.</p>
                      )}
                    </div>

                    {/* Comorbidities */}
                    <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                      <h3 className="text-sm font-bold text-white/40 uppercase tracking-wider mb-3 flex items-center gap-2">
                        <HeartPulse className="w-4 h-4" /> Comorbidities
                      </h3>
                      {patient.comorbidities && patient.comorbidities.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {patient.comorbidities.map(c => (
                            <span key={c} className="px-3 py-1 bg-white/10 rounded-lg text-sm">{c}</span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-white/30 text-sm italic">None recorded.</p>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Administrative Info */}
                  <div className="space-y-6">
                    {/* Emergency Contact */}
                    <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                      <h3 className="text-sm font-bold text-white/40 uppercase tracking-wider mb-3 flex items-center gap-2">
                        <Phone className="w-4 h-4" /> Emergency Contact
                      </h3>
                      {patient.emergency_contact_name ? (
                        <div className="space-y-2">
                          <p className="font-medium text-white">{patient.emergency_contact_name}</p>
                          <p className="text-sm text-white/60">Relationship: {patient.emergency_contact_relationship || "—"}</p>
                          <p className="text-sm text-cyan-400">{patient.emergency_contact_phone || "—"}</p>
                        </div>
                      ) : (
                        <p className="text-white/30 text-sm italic">Not provided.</p>
                      )}
                    </div>

                    {/* Insurance Info */}
                    <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                      <h3 className="text-sm font-bold text-white/40 uppercase tracking-wider mb-3 flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4" /> Insurance Information
                      </h3>
                      {patient.insurance_provider ? (
                        <div className="space-y-2">
                          <p className="font-medium text-white">{patient.insurance_provider}</p>
                          <p className="text-sm text-white/60">Policy: {patient.insurance_policy_number || "—"}</p>
                          <p className="text-sm text-white/60">Coverage: {patient.insurance_coverage_type || "—"}</p>
                        </div>
                      ) : (
                        <p className="text-white/30 text-sm italic">Not provided.</p>
                      )}
                    </div>

                    {/* Referring Doctor */}
                    <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                      <h3 className="text-sm font-bold text-white/40 uppercase tracking-wider mb-3 flex items-center gap-2">
                        <Building2 className="w-4 h-4" /> Referring Doctor
                      </h3>
                      {patient.referring_doctor_name ? (
                        <div className="space-y-1">
                          <p className="font-medium text-white">{patient.referring_doctor_name}</p>
                          <p className="text-sm text-white/60">{patient.referring_doctor_contact || "—"}</p>
                        </div>
                      ) : (
                        <p className="text-white/30 text-sm italic">Self-referred or not recorded.</p>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "scans" && (
              <motion.div key="scans" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <ScansTab patientId={id as string} />
              </motion.div>
            )}

            {activeTab === "notes" && (
              <motion.div key="notes" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <NotesTab patientId={id as string} />
              </motion.div>
            )}

            {activeTab === "appointments" && (
              <motion.div key="appointments" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <AppointmentsTab patientId={id as string} />
              </motion.div>
            )}

            {activeTab === "documents" && (
              <motion.div key="documents" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <DocumentsTab patientId={id as string} />
              </motion.div>
            )}

            {activeTab === "analytics" && (
              <motion.div key="analytics" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <AnalyticsTab patientId={id as string} />
              </motion.div>
            )}

            {activeTab === "export" && (
              <motion.div key="export" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <CommunicationTab patientId={id as string} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

      </div>
    </AppLayout>
  );
}
