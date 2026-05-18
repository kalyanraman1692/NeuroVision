"use client";

import { useState, useCallback, useEffect } from "react";
import { UploadCloud, FileImage, AlertCircle, CheckCircle2, Brain, Download, Activity, Target, Clock, ShieldAlert, ArrowUpRight, ArrowDownRight, History, BellRing } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { api, getApiErrorDetail, getApiOrigin, formatRelativeTime } from "@/lib/api";
import AppLayout from "@/components/AppLayout";
import SecureImage from "@/components/SecureImage";
import TumorInfoPanel from "@/components/TumorInfoPanel";
import DoctorReviewPanel from "@/components/DoctorReviewPanel";
import ReportQAPanel from "@/components/ReportQAPanel";
import TreatmentRecommendations from "@/components/TreatmentRecommendations";

interface PatientRow {
  id: string;
  first_name: string;
  last_name: string;
}

interface AnalyticsSummary {
  total_scans: number;
  tumor_detected_count: number;
  no_tumor_count: number;
  avg_confidence: number;
}

interface DashboardOverview {
  pending_review_count: number;
  low_confidence_alerts: {
    scan_id: string;
    patient_name: string;
    prediction: string;
    confidence: number;
    created_at: string;
  }[];
  recent_activity: {
    id: string;
    action: string;
    detail: string | null;
    timestamp: string;
  }[];
  trends: {
    total_scans_pct: number | null;
    tumors_pct: number | null;
    no_tumor_pct: number | null;
    avg_confidence_pct: number | null;
  };
}

interface UserMe {
  name: string;
}

interface PredictResult {
  id: string;
  prediction: string;
  confidence: number;
  probabilities: Record<string, number>;
  heatmap_image_url?: string | null;
  original_image_url: string;
  processing_time_ms: number;
  explanation?: string;
}

function greetingForHour(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function TrendBadge({ value }: { value: number | null | undefined }) {
  if (value == null) return null;
  const up = value >= 0;
  return (
    <span className={`flex items-center gap-1 text-xs font-bold ${up ? "text-green-400" : "text-red-400"}`}>
      {up ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
      {Math.abs(value)}%
    </span>
  );
}

export default function Dashboard() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<PredictResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const [patients, setPatients] = useState<PatientRow[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [user, setUser] = useState<UserMe | null>(null);
  const [exporting, setExporting] = useState(false);

  async function fetchDashboardData() {
    try {
      const [patientsRes, analyticsRes, overviewRes, meRes] = await Promise.all([
        api.get<PatientRow[]>("/patients"),
        api.get<AnalyticsSummary>("/analytics/summary"),
        api.get<DashboardOverview>("/analytics/overview"),
        api.get<UserMe>("/auth/me"),
      ]);
      setPatients(patientsRes.data);
      setAnalytics(analyticsRes.data);
      setOverview(overviewRes.data);
      setUser(meRes.data);
    } catch {
      console.error("Failed to load dashboard data");
    }
  }

  useEffect(() => {
    const id = window.setTimeout(() => {
      void fetchDashboardData();
    }, 0);
    return () => clearTimeout(id);
  }, []);

  function handleFileSelection(selectedFile: File) {
    setError(null);
    setFile(selectedFile);
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    setResult(null);
  }

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile && droppedFile.type.startsWith("image/")) {
      handleFileSelection(droppedFile);
    } else {
      setError("Please drop a valid image file.");
    }
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      handleFileSelection(selectedFile);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    if (!selectedPatientId) {
      setError("Please select a patient before analyzing the MRI scan.");
      return;
    }

    setIsAnalyzing(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("patient_id", selectedPatientId);

    try {
      const response = await api.post("/predict", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const data = response.data as PredictResult;
      setResult(data);
      void fetchDashboardData();

      const message = `${data.prediction} detected with ${(data.confidence * 100).toFixed(0)}% confidence.${data.confidence < 0.8 ? " Manual review recommended." : ""}`;
      api
        .post("/audio/tts", { text: message })
        .then((res) => {
          const audio = new Audio(`${getApiOrigin()}${res.data.url}`);
          audio.play().catch((e) => console.error("Audio playback blocked:", e));
        })
        .catch((err) => console.error("TTS failed:", err));

      api
        .get(`/predict/${data.id}/explanation`)
        .then((res) => {
          setResult((prev) => (prev ? { ...prev, explanation: res.data.explanation } : prev));
        })
        .catch((err) => console.error("Failed to fetch explanation:", err));
    } catch (err: unknown) {
      setError(getApiErrorDetail(err, "An error occurred during analysis."));
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDownloadPDF = async () => {
    if (!result) return;
    try {
      const res = await api.post(`/reports/${result.id}?patient_id=${selectedPatientId}`);
      const reportId = res.data.id;

      const downloadRes = await api.get(`/reports/${reportId}/download`, { responseType: "blob" });
      const blob = new Blob([downloadRes.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Report_${res.data.report_number}.pdf`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Failed to download PDF", e);
      alert("Failed to generate PDF report.");
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const res = await api.get("/analytics/export", { responseType: "blob" });
      const blob = new Blob([res.data], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "clinic_analytics_export.csv";
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      console.error("CSV export failed", e);
      alert("Failed to export analytics CSV.");
    } finally {
      setExporting(false);
    }
  };

  const doctorName = user?.name?.split(" ")[0] ?? "Doctor";
  const pendingCount = overview?.pending_review_count ?? 0;

  return (
    <AppLayout>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="max-w-7xl mx-auto space-y-8"
      >
        <header className="mb-6">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="flex justify-between items-center mb-2"
          >
            <h1 className="text-3xl font-bold font-syne">
              {greetingForHour(new Date().getHours())}, Dr. {doctorName} 👋
            </h1>
            {analytics && (
              <button
                type="button"
                onClick={() => void handleExportCsv()}
                disabled={exporting}
                className="bg-white/10 hover:bg-white/20 px-4 py-2 rounded-lg flex items-center gap-2 transition-colors text-sm font-medium disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                {exporting ? "Exporting…" : "Export Clinic CSV"}
              </button>
            )}
          </motion.div>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-white/60"
          >
            It&apos;s{" "}
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
            .{" "}
            {pendingCount === 0
              ? "No scans pending review."
              : `You have ${pendingCount} scan${pendingCount === 1 ? "" : "s"} pending review.`}
          </motion.p>
        </header>

        {analytics && overview && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
          >
            <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex flex-col gap-4 hover:border-cyan-500/30 transition-colors">
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="flex items-center justify-between"
              >
                <motion.div whileHover={{ scale: 1.1 }} className="p-3 bg-blue-500/20 rounded-lg text-blue-400">
                  <Activity className="w-5 h-5" />
                </motion.div>
                <TrendBadge value={overview.trends.total_scans_pct} />
              </motion.div>
              <div>
                <p className="text-3xl font-bold">{analytics.total_scans}</p>
                <p className="text-sm text-white/60">Total Scans</p>
                <p className="text-[10px] text-white/30 mt-1">vs prior 30 days</p>
              </div>
            </div>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="bg-white/5 border border-white/10 rounded-xl p-4 flex flex-col gap-4 hover:border-cyan-500/30 transition-colors"
            >
              <div className="flex items-center justify-between">
                <motion.div whileHover={{ scale: 1.1 }} className="p-3 bg-red-500/20 rounded-lg text-red-400">
                  <AlertCircle className="w-5 h-5" />
                </motion.div>
                <TrendBadge value={overview.trends.tumors_pct} />
              </div>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }}>
                <p className="text-3xl font-bold">{analytics.tumor_detected_count}</p>
                <p className="text-sm text-white/60">Tumors Detected</p>
                <p className="text-[10px] text-white/30 mt-1">vs prior 30 days</p>
              </motion.div>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="bg-white/5 border border-white/10 rounded-xl p-4 flex flex-col gap-4 hover:border-cyan-500/30 transition-colors"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.35 }}
                className="flex items-center justify-between"
              >
                <motion.div whileHover={{ scale: 1.1 }} className="p-3 bg-green-500/20 rounded-lg text-green-400">
                  <CheckCircle2 className="w-5 h-5" />
                </motion.div>
                <TrendBadge value={overview.trends.no_tumor_pct} />
              </motion.div>
              <div>
                <p className="text-3xl font-bold">{analytics.no_tumor_count}</p>
                <p className="text-sm text-white/60">No Tumor</p>
                <p className="text-[10px] text-white/30 mt-1">vs prior 30 days</p>
              </div>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
              className="bg-white/5 border border-white/10 rounded-xl p-4 flex flex-col gap-4 hover:border-cyan-500/30 transition-colors"
            >
              <div className="flex items-center justify-between">
                <motion.div whileHover={{ scale: 1.1 }} className="p-3 bg-purple-500/20 rounded-lg text-purple-400">
                  <Target className="w-5 h-5" />
                </motion.div>
                <TrendBadge value={overview.trends.avg_confidence_pct} />
              </div>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45 }}>
                <p className="text-3xl font-bold">{(analytics.avg_confidence * 100).toFixed(1)}%</p>
                <p className="text-sm text-white/60">Avg Confidence</p>
                <p className="text-[10px] text-white/30 mt-1">vs prior 30 days</p>
              </motion.div>
            </motion.div>
          </motion.div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <div className="space-y-4">
              <h2 className="text-xl font-bold font-syne flex items-center">
                <UploadCloud className="mr-2 text-cyan-400" /> Upload MRI Scan
              </h2>

              <div className={`bg-white/5 border rounded-xl p-4 transition-colors ${
                selectedPatientId ? "border-cyan-500/40" : "border-red-500/40"
              }`}>
                <label className="text-sm font-medium mb-2 flex items-center gap-1">
                  <span className={selectedPatientId ? "text-white/60" : "text-red-400"}>Select Patient</span>
                  <span className="text-red-400">*</span>
                  {!selectedPatientId && (
                    <span className="ml-auto text-xs text-red-400/80 font-normal">Required to analyze</span>
                  )}
                  {selectedPatientId && (
                    <span className="ml-auto text-xs text-cyan-400 font-normal">✓ Patient selected</span>
                  )}
                </label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => { setSelectedPatientId(e.target.value); setError(null); }}
                  className={`w-full bg-black/50 border rounded-lg p-2 text-white focus:outline-none transition-colors ${
                    selectedPatientId
                      ? "border-cyan-500/40 focus:border-cyan-500"
                      : "border-red-500/40 focus:border-red-500"
                  }`}
                >
                  <option value="">-- Select Patient (Required) --</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.first_name} {p.last_name}
                    </option>
                  ))}
                </select>
              </div>

              <motion.div
                layout
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`relative border-2 border-dashed rounded-2xl p-12 flex flex-col items-center justify-center transition-all duration-300 ${
                  isDragging
                    ? "border-cyan-400 bg-cyan-400/10 shadow-[0_0_15px_rgba(34,211,238,0.5)]"
                    : "border-white/20 bg-white/5 hover:border-white/40"
                }`}
              >
                <input
                  type="file"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  onChange={handleFileChange}
                  accept="image/*"
                />

                {!previewUrl ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center pointer-events-none"
                  >
                    <FileImage className="w-16 h-16 text-white/40 mb-4 mx-auto" />
                    <p className="text-lg font-medium mb-2">Drag & Drop MRI scan here</p>
                    <p className="text-sm text-white/50">Supports JPEG, PNG (Max 10MB)</p>
                  </motion.div>
                ) : (
                  <div className="relative w-full aspect-square max-w-sm mx-auto rounded-lg overflow-hidden border border-white/10 pointer-events-none">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </motion.div>

              {error && (
                <div className="p-4 bg-red-500/20 border border-red-500/50 rounded-xl flex items-center text-red-400">
                  <AlertCircle className="w-5 h-5 mr-2" />
                  {error}
                </div>
              )}

              <button
                onClick={handleUpload}
                disabled={!file || !selectedPatientId || isAnalyzing}
                className={`w-full py-4 rounded-xl font-bold text-lg transition-all ${
                  !file || !selectedPatientId || isAnalyzing
                    ? "bg-white/10 text-white/40 cursor-not-allowed"
                    : "bg-cyan-500 text-black hover:bg-cyan-400 hover:shadow-[0_0_15px_rgba(34,211,238,0.5)] hover:-translate-y-1"
                }`}
                title={!selectedPatientId ? "Select a patient first" : !file ? "Upload an MRI scan first" : ""}
              >
                {isAnalyzing ? (
                  <span className="flex items-center justify-center text-white">
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                      className="w-5 h-5 border-2 border-white border-t-transparent rounded-full mr-2"
                    />
                    Analyzing MRI...
                  </span>
                ) : !selectedPatientId ? (
                  "Select a Patient to Analyze"
                ) : (
                  "Analyze Scan"
                )}
              </button>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="space-y-4"
            >
              <h2 className="text-xl font-bold font-syne flex items-center justify-between">
                <span className="flex items-center">
                  <CheckCircle2 className="mr-2 text-cyan-400" /> Analysis Results
                </span>
                {result && (
                  <button
                    onClick={handleDownloadPDF}
                    className="text-sm bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg flex items-center gap-2 transition-colors"
                  >
                    <Download className="w-4 h-4" /> PDF Report
                  </button>
                )}
              </h2>

              <div className="bg-white/5 border border-white/10 rounded-2xl p-6 min-h-[400px] flex flex-col justify-center relative overflow-hidden">
                <AnimatePresence mode="wait">
                  {!result && !isAnalyzing && (
                    <motion.div
                      key="empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="text-center text-white/40"
                    >
                      <Brain className="w-16 h-16 mx-auto mb-4 opacity-50 text-cyan-400" />
                      <p>Upload a scan to see AI predictions</p>
                    </motion.div>
                  )}

                  {isAnalyzing && (
                    <motion.div
                      key="analyzing"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="absolute inset-0 z-10 bg-black/50 backdrop-blur-sm flex flex-col items-center justify-center"
                    >
                      <div className="w-16 h-16 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin mb-4" />
                      <p className="font-syne font-bold text-xl text-cyan-400 animate-pulse">
                        Running Neural Network...
                      </p>
                    </motion.div>
                  )}

                  {result && (
                    <motion.div
                      key="result"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-6"
                      aria-live="polite"
                    >
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3 text-xs text-yellow-500 flex items-start gap-2"
                      >
                        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                        <p>
                          <strong>Clinical Disclaimer:</strong> This AI prediction is for assistive purposes only
                          and does not constitute a formal medical diagnosis. Always verify with a certified
                          radiologist.
                        </p>
                      </motion.div>

                      {result.confidence < 0.7 && (
                        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-xs text-red-400 flex items-center gap-2">
                          <AlertCircle className="w-4 h-4" />
                          <p>
                            <strong>Low Confidence Warning:</strong> The model is less than 70% confident in this
                            prediction. Please exercise caution.
                          </p>
                        </div>
                      )}

                      <div className="flex items-center justify-between border-b border-white/10 pb-6">
                        <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 }}>
                          <p className="text-sm text-white/40 uppercase tracking-wider mb-1">Primary Finding</p>
                          <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.2 }}
                            className="flex items-center gap-3"
                          >
                            <h3 className="text-3xl font-bold font-syne capitalize text-white">
                              {result.prediction.replace("_", " ")}
                            </h3>
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-bold ${
                                result.prediction === "no_tumor"
                                  ? "bg-green-500/20 text-green-400"
                                  : "bg-red-500/20 text-red-400"
                              }`}
                            >
                              {(result.confidence * 100).toFixed(1)}% Confidence
                            </span>
                          </motion.div>
                        </motion.div>
                      </div>

                      {result.heatmap_image_url && (
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs text-white/40 mb-2">Original MRI</p>
                            <SecureImage
                              src={result.original_image_url}
                              alt="Original"
                              className="w-full aspect-square object-cover rounded-lg border border-white/10"
                            />
                          </div>
                          <div>
                            <p className="text-xs text-white/40 mb-2">Grad-CAM Heatmap</p>
                            <SecureImage
                              src={result.heatmap_image_url}
                              alt="Heatmap"
                              className="w-full aspect-square object-cover rounded-lg border border-white/10"
                            />
                          </div>
                        </div>
                      )}

                      {result.explanation ? (
                        <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-lg p-4">
                          <p className="text-sm font-bold text-cyan-400 mb-1 flex items-center gap-2">
                            <Brain className="w-4 h-4" /> AI Heatmap Explanation
                          </p>
                          <p className="text-sm text-white/80 leading-relaxed">{result.explanation}</p>
                        </div>
                      ) : (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="bg-white/5 border border-white/10 rounded-lg p-4 flex items-center gap-2 text-white/40"
                        >
                          <div className="w-4 h-4 border-2 border-white/40 border-t-transparent rounded-full animate-spin" />
                          <span className="text-sm">Generating clinical explanation...</span>
                        </motion.div>
                      )}

                      <div>
                        <p className="text-sm text-white/40 uppercase tracking-wider mb-3 flex items-center justify-between">
                          Class Probabilities
                          <span className="text-xs font-mono text-white/40 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {result.processing_time_ms}ms inference
                          </span>
                        </p>
                        <div className="space-y-3">
                          {Object.entries(result.probabilities || {}).map(([key, value]) => {
                            const val = value as number;
                            const percentage = (val * 100).toFixed(1);
                            const isDanger = key !== "no_tumor";
                            return (
                              <div key={key}>
                                <motion.div
                                  initial={{ opacity: 0, x: -10 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: 0.1 }}
                                  className="flex justify-between text-sm mb-1"
                                >
                                  <span className="capitalize">{key.replace("_", " ")}</span>
                                  <span>{percentage}%</span>
                                </motion.div>
                                <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${percentage}%` }}
                                    transition={{ duration: 1, ease: "easeOut" }}
                                    className={`h-full ${isDanger ? "bg-red-500" : "bg-green-500"}`}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <TumorInfoPanel prediction={result.prediction} />
                      <TreatmentRecommendations scanId={result.id} />
                      <DoctorReviewPanel scanId={result.id} />
                      <ReportQAPanel scanId={result.id} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          </div>

          <div className="space-y-6">
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.25 }}
              className="bg-white/5 border border-white/10 rounded-2xl p-5"
            >
              <h3 className="font-syne font-bold flex items-center gap-2 mb-4">
                <BellRing className="text-yellow-500 w-5 h-5" /> Action Required
              </h3>
              <div className="space-y-3">
                {overview && overview.low_confidence_alerts.length === 0 && (
                  <p className="text-sm text-white/40 text-center py-4">No low-confidence scans need review.</p>
                )}
                {overview?.low_confidence_alerts.map((alert) => (
                  <div
                    key={alert.scan_id}
                    className="bg-yellow-500/10 border border-yellow-500/30 p-3 rounded-xl transition-all hover:bg-yellow-500/20"
                  >
                    <motion.div
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex justify-between items-start mb-1"
                    >
                      <span className="font-bold text-sm text-yellow-400">{alert.patient_name}</span>
                      <span className="text-[10px] text-yellow-500/70">
                        {formatRelativeTime(alert.created_at)}
                      </span>
                    </motion.div>
                    <p className="text-xs text-white/70 mb-3">
                      AI predicted <span className="text-white font-medium">{alert.prediction}</span> with only{" "}
                      <span className="text-red-400 font-bold">{(alert.confidence * 100).toFixed(0)}%</span>{" "}
                      confidence.
                    </p>
                    <button
                      type="button"
                      onClick={() => router.push("/history")}
                      className="w-full py-2 bg-yellow-500/20 hover:bg-yellow-500/30 text-yellow-400 text-xs font-bold rounded-lg transition-colors border border-yellow-500/20"
                    >
                      Review Case Now
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.35 }}
              className="bg-white/5 border border-white/10 rounded-2xl p-5"
            >
              <h3 className="font-syne font-bold flex items-center gap-2 mb-4">
                <History className="text-cyan-400 w-5 h-5" /> Recent Activity
              </h3>
              <motion.div layout className="space-y-4">
                {overview && overview.recent_activity.length === 0 && (
                  <p className="text-sm text-white/40 text-center py-4">No recent activity yet.</p>
                )}
                {overview?.recent_activity.map((act, i) => (
                  <motion.div
                    key={act.id}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05 * i }}
                    className="flex gap-3 relative"
                  >
                    {i !== overview.recent_activity.length - 1 && (
                      <motion.div
                        initial={{ scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{ delay: 0.1 + i * 0.05 }}
                        className="absolute left-4 top-8 bottom-[-16px] w-px bg-white/10 origin-top"
                      />
                    )}
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-zinc-700 to-zinc-800 flex items-center justify-center shrink-0 border border-white/10 text-xs font-bold z-10">
                      {doctorName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm text-white/90">
                        You <span className="text-white/50">{act.action}</span>
                        {act.detail ? (
                          <>
                            {" "}
                            <span className="font-medium text-white">({act.detail.slice(0, 8)}…)</span>
                          </>
                        ) : null}
                        .
                      </p>
                      <p className="text-[10px] text-white/40 mt-0.5">{formatRelativeTime(act.timestamp)}</p>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>
          </div>
        </div>
      </motion.div>
    </AppLayout>
  );
}
