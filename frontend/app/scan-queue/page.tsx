"use client";
import { useState, useRef, DragEvent, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity, UploadCloud, X, Play, Pause, Trash2,
  CheckCircle2, AlertCircle, Loader2, FileImage, Clock, ChevronDown, ChevronUp, Users
} from "lucide-react";
import { api } from "@/lib/api";
import AppLayout from "@/components/AppLayout";
import { useTranslation } from "react-i18next";

type QueueStatus = "pending" | "processing" | "done" | "failed";

interface QueueItem {
  id: string;
  file: File;
  patientId: string;
  status: QueueStatus;
  result?: { prediction: string; confidence: number };
  error?: string;
}

interface Patient { id: string; first_name: string; last_name: string; }

export default function ScanQueuePage() {
  const { t } = useTranslation();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [patientsLoaded, setPatientsLoaded] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef(false);

  const loadPatients = useCallback(async () => {
    if (patientsLoaded) return;
    try {
      const res = await api.get<Patient[]>("/patients");
      setPatients(res.data);
      setPatientsLoaded(true);
    } catch { /* silent */ }
  }, [patientsLoaded]);

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const validTypes = ["image/jpeg", "image/png", "application/dicom"];
    const newItems: QueueItem[] = Array.from(files)
      .filter(f => validTypes.includes(f.type) || f.name.endsWith(".dcm"))
      .map(f => ({
        id: crypto.randomUUID(),
        file: f,
        patientId: selectedPatient,
        status: "pending",
      }));
    setQueue(prev => [...prev, ...newItems]);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault(); setIsDragOver(false);
    addFiles(e.dataTransfer.files);
  };

  const removeItem = (id: string) =>
    setQueue(prev => prev.filter(i => i.id !== id));

  const clearDone = () =>
    setQueue(prev => prev.filter(i => i.status === "pending" || i.status === "processing"));

  const updateItem = (id: string, patch: Partial<QueueItem>) =>
    setQueue(prev => prev.map(i => i.id === id ? { ...i, ...patch } : i));

  const processQueue = async () => {
    abortRef.current = false;
    setIsRunning(true);
    const pending = queue.filter(i => i.status === "pending");
    for (const item of pending) {
      if (abortRef.current) break;
      updateItem(item.id, { status: "processing" });
      try {
        const formData = new FormData();
        formData.append("file", item.file);
        if (item.patientId) formData.append("patient_id", item.patientId);
        const res = await api.post("/predict", formData, {
          headers: { "Content-Type": "multipart/form-data" }
        });
        updateItem(item.id, {
          status: "done",
          result: { prediction: res.data.prediction, confidence: res.data.confidence }
        });
      } catch (err: any) {
        updateItem(item.id, {
          status: "failed",
          error: err.response?.data?.detail || "Prediction failed"
        });
      }
    }
    setIsRunning(false);
  };

  const stopQueue = () => { abortRef.current = true; setIsRunning(false); };

  const pendingCount = queue.filter(i => i.status === "pending").length;
  const doneCount = queue.filter(i => i.status === "done").length;
  const failedCount = queue.filter(i => i.status === "failed").length;

  const predictionColor = (p: string) => {
    if (p === "no_tumor") return "text-green-400";
    if (p === "glioma") return "text-red-400";
    if (p === "meningioma") return "text-orange-400";
    return "text-yellow-400";
  };

  const statusBadge = (item: QueueItem) => {
    if (item.status === "pending") return <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 text-white/60 flex items-center gap-1"><Clock className="w-3 h-3" /> Pending</span>;
    if (item.status === "processing") return <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Processing</span>;
    if (item.status === "done") return <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/20 text-green-400 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Done</span>;
    return <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> Failed</span>;
  };

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold font-syne flex items-center gap-3">
              <Activity className="text-cyan-400" /> {t("Scan Queue")}
            </h1>
            <p className="text-white/60 mt-1">Add MRI scans and process them one-by-one with AI prediction.</p>
          </div>
          <div className="flex items-center gap-3">
            {doneCount + failedCount > 0 && (
              <button onClick={clearDone} className="text-sm text-white/50 hover:text-white flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-white/5 transition-colors">
                <Trash2 className="w-4 h-4" /> Clear Finished
              </button>
            )}
            {pendingCount > 0 && !isRunning && (
              <button onClick={processQueue} className="bg-cyan-500 hover:bg-cyan-400 text-black font-bold px-5 py-2 rounded-xl flex items-center gap-2 transition-colors shadow-lg shadow-cyan-500/20">
                <Play className="w-4 h-4" /> Start Processing ({pendingCount})
              </button>
            )}
            {isRunning && (
              <button onClick={stopQueue} className="bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 font-bold px-5 py-2 rounded-xl flex items-center gap-2 transition-colors">
                <Pause className="w-4 h-4" /> Pause Queue
              </button>
            )}
          </div>
        </div>

        {/* Stats Row */}
        {queue.length > 0 && (
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: "Pending", value: pendingCount, color: "text-white" },
              { label: "Completed", value: doneCount, color: "text-green-400" },
              { label: "Failed", value: failedCount, color: "text-red-400" },
            ].map(s => (
              <div key={s.label} className="bg-white/5 border border-white/10 rounded-xl p-4 text-center">
                <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-xs text-white/50 mt-1">{s.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Patient Selector */}
        <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex items-center gap-3">
          <Users className="w-5 h-5 text-cyan-400 shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-medium mb-1">Link scans to patient <span className="text-white/40">(optional)</span></p>
            <select
              onFocus={loadPatients}
              value={selectedPatient}
              onChange={e => setSelectedPatient(e.target.value)}
              className="w-full bg-black/50 border border-white/10 rounded-lg p-2 text-sm text-white focus:border-cyan-500 outline-none"
            >
              <option value="">— Anonymous / No Patient —</option>
              {patients.map(p => (
                <option key={p.id} value={p.id}>{p.first_name} {p.last_name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Drag & Drop Zone */}
        <div
          onDragOver={e => { e.preventDefault(); setIsDragOver(true); }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all duration-200 ${
            isDragOver
              ? "border-cyan-400 bg-cyan-400/10 scale-[1.01]"
              : "border-white/20 bg-white/5 hover:border-white/40 hover:bg-white/10"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,.dcm"
            multiple
            className="hidden"
            onChange={e => addFiles(e.target.files)}
          />
          <UploadCloud className={`w-12 h-12 mx-auto mb-3 ${isDragOver ? "text-cyan-400" : "text-white/30"}`} />
          <p className="font-medium text-white/80">Drag & drop MRI scans here</p>
          <p className="text-sm text-white/40 mt-1">or <span className="text-cyan-400">click to browse</span> — select multiple files at once</p>
          <p className="text-xs text-white/30 mt-2">Supports JPEG, PNG, DICOM (.dcm)</p>
        </div>

        {/* Queue List */}
        {queue.length === 0 ? (
          <div className="bg-white/5 border border-white/10 rounded-2xl p-12 flex flex-col items-center justify-center text-center">
            <CheckCircle2 className="w-12 h-12 text-green-500 mb-4" />
            <h3 className="text-xl font-bold text-white mb-2">Queue is empty</h3>
            <p className="text-white/50">Drag & drop MRI files above to add them to the processing queue.</p>
          </div>
        ) : (
          <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-white/10 flex justify-between items-center bg-white/[0.02]">
              <h3 className="font-bold text-sm text-white/70 uppercase tracking-wider">Queue ({queue.length} scans)</h3>
            </div>
            <div className="divide-y divide-white/5">
              <AnimatePresence initial={false}>
                {queue.map((item) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="px-4 py-3 flex items-center gap-4"
                  >
                    <FileImage className="w-8 h-8 text-white/30 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white truncate">{item.file.name}</p>
                      <p className="text-xs text-white/40">{(item.file.size / 1024).toFixed(1)} KB</p>
                      {item.status === "done" && item.result && (
                        <p className={`text-xs mt-1 font-medium ${predictionColor(item.result.prediction)}`}>
                          {item.result.prediction.replace("_", " ")} — {(item.result.confidence * 100).toFixed(1)}% confidence
                        </p>
                      )}
                      {item.status === "failed" && (
                        <p className="text-xs text-red-400 mt-1">{item.error}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      {statusBadge(item)}
                      {item.status === "pending" && (
                        <button onClick={() => removeItem(item.id)} className="text-white/30 hover:text-red-400 transition-colors">
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        )}

        {/* Progress bar when running */}
        {isRunning && (
          <div className="bg-white/5 border border-white/10 rounded-xl p-4">
            <div className="flex justify-between text-xs text-white/60 mb-2">
              <span>Processing queue...</span>
              <span>{doneCount + failedCount} / {queue.length}</span>
            </div>
            <div className="h-2 bg-white/10 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full"
                animate={{ width: `${((doneCount + failedCount) / queue.length) * 100}%` }}
                transition={{ duration: 0.4 }}
              />
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
