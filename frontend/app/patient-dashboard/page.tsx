"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity, Brain, FileText, Calendar, Download, FileImage,
  Stethoscope, LogOut, User, BrainCircuit, ChevronRight,
  Shield, Clock, AlertCircle, CheckCircle2, Loader2, Home
} from "lucide-react";
import SecureImage from "@/components/SecureImage";
import TumorInfoPanel from "@/components/TumorInfoPanel";
import ReportQAPanel from "@/components/ReportQAPanel";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useTranslation } from "react-i18next";
import "@/lib/i18n";
import { useRouter } from "next/navigation";

interface ScanData {
  id: string;
  prediction: string;
  confidence: number;
  probabilities: Record<string, number>;
  heatmap_image_url?: string;
  original_image_url: string;
  created_at: string;
  prescription?: string | null;
}

interface PatientProfile {
  first_name: string;
  last_name: string;
  email: string;
  date_of_birth?: string;
  gender?: string;
  medical_history?: string;
}

type Tab = "scans" | "prescriptions" | "insights" | "profile";

const PRED_COLOR: Record<string, string> = {
  glioma: "text-red-400 bg-red-500/10 border-red-500/30",
  meningioma: "text-orange-400 bg-orange-500/10 border-orange-500/30",
  pituitary: "text-yellow-400 bg-yellow-500/10 border-yellow-500/30",
  no_tumor: "text-green-400 bg-green-500/10 border-green-500/30",
};

export default function PatientDashboard() {
  const router = useRouter();
  const { t } = useTranslation();
  const [scans, setScans] = useState<ScanData[]>([]);
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [selectedScan, setSelectedScan] = useState<ScanData | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("scans");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        const meRes = await api.get("/auth/me");
        const me = meRes.data;
        if (me.role !== "patient" || !me.patient_id) {
          setError("Access denied. This portal is for patients only.");
          setLoading(false);
          return;
        }
        const [scansRes, profileRes] = await Promise.all([
          api.get(`/patients/${me.patient_id}/scans`),
          api.get(`/patients/${me.patient_id}`),
        ]);
        setScans(scansRes.data);
        setProfile(profileRes.data);
        if (scansRes.data.length > 0) setSelectedScan(scansRes.data[0]);
      } catch {
        setError("Failed to load your portal. Please try logging in again.");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  useEffect(() => {
    if (!selectedScan) return;
    setExplanation(null);
    api.get(`/predict/${selectedScan.id}/explanation`)
      .then(res => setExplanation(res.data.explanation))
      .catch(() => setExplanation("Explanation unavailable."));
  }, [selectedScan]);

  const handleDownloadPDF = async (scanId: string) => {
    try {
      const res = await api.post(`/reports/${scanId}`);
      const dlRes = await api.get(`/reports/${res.data.id}/download`, { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([dlRes.data], { type: "application/pdf" }));
      Object.assign(document.createElement("a"), { href: url, download: `Report_${res.data.report_number}.pdf` }).click();
    } catch {
      alert("Failed to generate PDF report.");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    router.push("/login");
  };

  const NAV_TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: "scans", label: t("My Scans"), icon: FileImage },
    { id: "prescriptions", label: t("Prescriptions"), icon: Stethoscope },
    { id: "insights", label: t("AI Insights"), icon: Brain },
    { id: "profile", label: t("My Profile"), icon: User },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 text-cyan-400 animate-spin" />
          <p className="text-white/60">Loading your patient portal...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4">
        <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-8 max-w-md text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Access Error</h2>
          <p className="text-white/60 mb-6">{error}</p>
          <button onClick={() => router.push("/login")} className="px-6 py-2 bg-cyan-500 text-black font-bold rounded-lg hover:bg-cyan-400 transition-colors">
            Back to Login
          </button>
        </div>
      </div>
    );
  }

  const scansWithPrescription = scans.filter(s => s.prescription);
  const tumorScans = scans.filter(s => s.prediction !== "no_tumor");

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      {/* Top Navigation Bar */}
      <header className="h-16 bg-zinc-950/80 backdrop-blur-xl border-b border-white/10 sticky top-0 z-40 flex items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-cyan-500/10 rounded-xl border border-cyan-500/20">
            <BrainCircuit className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <span className="font-bold font-syne text-lg text-white">NeuroVision</span>
            <span className="text-[10px] text-white/40 ml-2 uppercase tracking-widest hidden sm:inline">Patient Portal</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {profile && (
            <div className="hidden sm:flex items-center gap-2 text-sm text-white/60">
              <User className="w-4 h-4" />
              <span>{profile.first_name} {profile.last_name}</span>
            </div>
          )}
          <LanguageSwitcher />
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-white/60 hover:text-red-400 hover:bg-red-500/10 transition-all text-sm"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">{t("Sign Out")}</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Sidebar Navigation */}
        <aside className="w-64 hidden md:flex flex-col bg-zinc-950/50 border-r border-white/10 p-4 gap-2 sticky top-16 h-[calc(100vh-4rem)]">
          {/* Patient Info Card */}
          {profile && (
            <div className="mb-4 p-4 bg-white/5 border border-white/10 rounded-xl">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-cyan-500/30 to-blue-500/30 border border-cyan-500/30 flex items-center justify-center mb-3 mx-auto">
                <User className="w-6 h-6 text-cyan-400" />
              </div>
              <p className="text-center font-bold text-white">{profile.first_name} {profile.last_name}</p>
              <p className="text-center text-xs text-white/40 mt-0.5">{profile.email}</p>
              <div className="mt-3 flex justify-center gap-4 text-center">
                <div>
                  <p className="text-lg font-bold text-cyan-400">{scans.length}</p>
                  <p className="text-[10px] text-white/40 uppercase">Scans</p>
                </div>
                <div className="w-px bg-white/10" />
                <div>
                  <p className="text-lg font-bold text-orange-400">{tumorScans.length}</p>
                  <p className="text-[10px] text-white/40 uppercase">Findings</p>
                </div>
              </div>
            </div>
          )}

          {/* Nav Links */}
          {NAV_TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all text-left ${
                activeTab === tab.id
                  ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                  : "text-white/50 hover:text-white hover:bg-white/5"
              }`}
            >
              <tab.icon className="w-4 h-4 shrink-0" />
              {tab.label}
              {tab.id === "prescriptions" && scansWithPrescription.length > 0 && (
                <span className="ml-auto text-xs bg-cyan-500/20 text-cyan-400 px-2 py-0.5 rounded-full">{scansWithPrescription.length}</span>
              )}
            </button>
          ))}

          <div className="mt-auto">
            <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-xl flex items-start gap-2">
              <Shield className="w-4 h-4 text-green-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-green-400/80 leading-relaxed">Your data is encrypted and HIPAA-compliant.</p>
            </div>
          </div>
        </aside>

        {/* Mobile tab bar */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 bg-zinc-950/95 border-t border-white/10 z-40 flex">
          {NAV_TABS.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex flex-col items-center gap-1 py-3 text-[10px] font-medium transition-colors ${activeTab === tab.id ? "text-cyan-400" : "text-white/40"}`}>
              <tab.icon className="w-5 h-5" />
              {tab.label.split(" ")[0]}
            </button>
          ))}
        </div>

        {/* Main Content */}
        <main className="flex-1 p-6 pb-24 md:pb-6 max-w-5xl">
          <AnimatePresence mode="wait">
            {/* ── MY SCANS ── */}
            {activeTab === "scans" && (
              <motion.div key="scans" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                <div>
                  <h2 className="text-2xl font-bold font-syne flex items-center gap-2">
                    <FileImage className="text-cyan-400" /> {t("My Scans")}
                  </h2>
                  <p className="text-white/50 mt-1 text-sm">All your MRI scans and AI analysis results.</p>
                </div>

                {scans.length === 0 ? (
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-16 text-center">
                    <FileImage className="w-16 h-16 text-white/20 mx-auto mb-4" />
                    <p className="text-white/50">No MRI scans on record yet.</p>
                    <p className="text-white/30 text-sm mt-1">Your doctor will upload your scans after your appointment.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">
                    {/* Scan List */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest px-1">Select a Scan</h3>
                      {scans.map(scan => (
                        <button key={scan.id} onClick={() => setSelectedScan(scan)}
                          className={`w-full text-left p-4 rounded-xl border transition-all ${
                            selectedScan?.id === scan.id
                              ? "bg-cyan-500/10 border-cyan-500/50 shadow-[0_0_15px_rgba(34,211,238,0.1)]"
                              : "bg-white/5 border-white/10 hover:bg-white/8"
                          }`}
                        >
                          <div className="flex justify-between items-start mb-2">
                            <span className="text-xs text-white/40 flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(scan.created_at).toLocaleDateString()}</span>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${PRED_COLOR[scan.prediction] ?? "text-white/60 bg-white/5 border-white/10"}`}>
                              {scan.prediction.replace("_", " ").toUpperCase()}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-white">MRI Brain Scan</p>
                          <p className="text-xs text-white/40 mt-0.5">AI Confidence: {(scan.confidence * 100).toFixed(1)}%</p>
                        </button>
                      ))}
                    </div>

                    {/* Scan Detail */}
                    {selectedScan && (
                      <AnimatePresence mode="wait">
                        <motion.div key={selectedScan.id} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="space-y-4">
                          <div className="flex justify-between items-center bg-white/5 border border-white/10 rounded-xl p-4">
                            <div>
                              <p className="text-xs text-white/40">Scan Date</p>
                              <p className="font-bold">{new Date(selectedScan.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</p>
                            </div>
                            <button onClick={() => handleDownloadPDF(selectedScan.id)}
                              className="bg-cyan-500 hover:bg-cyan-400 text-black px-4 py-2 rounded-lg font-bold flex items-center gap-2 text-sm transition-colors">
                              <Download className="w-4 h-4" /> Download PDF
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                              <p className="text-xs text-white/40 mb-2">Original MRI</p>
                              <SecureImage src={selectedScan.original_image_url} alt="MRI" className="w-full aspect-square object-cover rounded-lg" />
                            </div>
                            {selectedScan.heatmap_image_url && (
                              <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                                <p className="text-xs text-cyan-400 mb-2">AI Heatmap</p>
                                <SecureImage src={selectedScan.heatmap_image_url} alt="Heatmap" className="w-full aspect-square object-cover rounded-lg" />
                              </div>
                            )}
                          </div>
                        </motion.div>
                      </AnimatePresence>
                    )}
                  </div>
                )}
              </motion.div>
            )}

            {/* ── PRESCRIPTIONS ── */}
            {activeTab === "prescriptions" && (
              <motion.div key="rx" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                <div>
                  <h2 className="text-2xl font-bold font-syne flex items-center gap-2"><Stethoscope className="text-cyan-400" /> {t("Prescriptions")}</h2>
                  <p className="text-white/50 mt-1 text-sm">Medical notes and prescriptions from your doctor for each scan.</p>
                </div>
                {scansWithPrescription.length === 0 ? (
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-16 text-center">
                    <Stethoscope className="w-16 h-16 text-white/20 mx-auto mb-4" />
                    <p className="text-white/50">No prescriptions on record yet.</p>
                    <p className="text-white/30 text-sm mt-1">Your doctor will add notes after reviewing your scans.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {scansWithPrescription.map(scan => (
                      <div key={scan.id} className="bg-cyan-900/10 border border-cyan-500/20 rounded-2xl p-6">
                        <div className="flex justify-between items-center mb-4">
                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-white/40" />
                            <span className="text-sm text-white/60">{new Date(scan.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</span>
                          </div>
                          <span className={`text-xs px-3 py-1 rounded-full border font-bold ${PRED_COLOR[scan.prediction] ?? "text-white/60 bg-white/5 border-white/10"}`}>
                            {scan.prediction.replace("_", " ").toUpperCase()}
                          </span>
                        </div>
                        <div className="flex items-start gap-2 mb-3">
                          <FileText className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" />
                          <h3 className="font-bold text-cyan-400">Doctor's Notes & Prescription</h3>
                        </div>
                        <p className="text-white/80 whitespace-pre-wrap leading-relaxed bg-black/30 rounded-xl p-4 text-sm">{scan.prescription}</p>
                        <button onClick={() => handleDownloadPDF(scan.id)}
                          className="mt-4 text-sm text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors">
                          <Download className="w-3.5 h-3.5" /> Download full PDF report
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* ── AI INSIGHTS ── */}
            {activeTab === "insights" && (
              <motion.div key="insights" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                <div>
                  <h2 className="text-2xl font-bold font-syne flex items-center gap-2"><Brain className="text-cyan-400" /> {t("AI Insights")}</h2>
                  <p className="text-white/50 mt-1 text-sm">Plain-English explanations and information about your scan results.</p>
                </div>

                {scans.length === 0 ? (
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-16 text-center">
                    <Brain className="w-16 h-16 text-white/20 mx-auto mb-4" />
                    <p className="text-white/50">No scan insights yet.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Scan selector */}
                    <div className="flex gap-2 flex-wrap">
                      {scans.map(scan => (
                        <button key={scan.id} onClick={() => setSelectedScan(scan)}
                          className={`px-4 py-2 rounded-lg text-sm font-medium border transition-all ${
                            selectedScan?.id === scan.id ? "bg-cyan-500/10 border-cyan-500/50 text-cyan-400" : "bg-white/5 border-white/10 text-white/50 hover:text-white"
                          }`}>
                          {new Date(scan.created_at).toLocaleDateString()} — {scan.prediction.replace("_", " ")}
                        </button>
                      ))}
                    </div>

                    {selectedScan && (
                      <div className="space-y-4">
                        {/* AI Confidence Bar */}
                        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                          <h3 className="font-bold mb-4 flex items-center gap-2"><Activity className="w-4 h-4 text-cyan-400" /> Prediction Probabilities</h3>
                          <div className="space-y-3">
                            {Object.entries(selectedScan.probabilities).map(([cls, prob]) => (
                              <div key={cls}>
                                <div className="flex justify-between text-sm mb-1">
                                  <span className="capitalize text-white/70">{cls.replace("_", " ")}</span>
                                  <span className="font-bold">{(prob * 100).toFixed(1)}%</span>
                                </div>
                                <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                                  <motion.div initial={{ width: 0 }} animate={{ width: `${prob * 100}%` }} transition={{ duration: 0.6, ease: "easeOut" }}
                                    className={`h-full rounded-full ${cls === "no_tumor" ? "bg-green-500" : "bg-cyan-500"}`} />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Plain English Explanation */}
                        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                          <h3 className="font-bold mb-3 flex items-center gap-2"><Brain className="w-4 h-4 text-cyan-400" /> AI Explanation (Plain English)</h3>
                          {explanation ? (
                            <p className="text-white/80 leading-relaxed text-sm">{explanation}</p>
                          ) : (
                            <div className="flex items-center gap-2 text-white/40">
                              <Loader2 className="w-4 h-4 animate-spin" /> Loading explanation...
                            </div>
                          )}
                        </div>

                        {/* Tumor Info */}
                        <TumorInfoPanel prediction={selectedScan.prediction} />

                        {/* Patient Q&A */}
                        <ReportQAPanel scanId={selectedScan.id} />
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )}

            {/* ── PROFILE ── */}
            {activeTab === "profile" && (
              <motion.div key="profile" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                <div>
                  <h2 className="text-2xl font-bold font-syne flex items-center gap-2"><User className="text-cyan-400" /> {t("My Profile")}</h2>
                  <p className="text-white/50 mt-1 text-sm">Your personal and medical information on record.</p>
                </div>

                {profile && (
                  <div className="space-y-4">
                    <div className="bg-white/5 border border-white/10 rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
                      {[
                        { label: "First Name", value: profile.first_name },
                        { label: "Last Name", value: profile.last_name },
                        { label: "Email Address", value: profile.email },
                        { label: "Date of Birth", value: profile.date_of_birth ? new Date(profile.date_of_birth).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "—" },
                        { label: "Gender", value: profile.gender ?? "—" },
                      ].map(field => (
                        <div key={field.label}>
                          <p className="text-xs text-white/40 uppercase tracking-wider mb-1">{field.label}</p>
                          <p className="text-white font-medium">{field.value}</p>
                        </div>
                      ))}
                    </div>

                    {profile.medical_history && (
                      <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                        <p className="text-xs text-white/40 uppercase tracking-wider mb-2">Medical History</p>
                        <p className="text-white/80 leading-relaxed text-sm whitespace-pre-wrap">{profile.medical_history}</p>
                      </div>
                    )}

                    <div className="bg-green-500/10 border border-green-500/20 rounded-2xl p-5 flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-green-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold text-green-400 text-sm">Data Protected</p>
                        <p className="text-green-400/70 text-xs mt-0.5">All your MRI scans and medical records are encrypted with AES-256 and stored in compliance with HIPAA guidelines.</p>
                      </div>
                    </div>

                    <button onClick={handleLogout} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-all text-sm font-medium">
                      <LogOut className="w-4 h-4" /> {t("Sign Out")}
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
