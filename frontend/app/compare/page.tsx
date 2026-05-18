"use client";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Columns, Search, ChevronDown, ArrowRight, BrainCircuit,
  TrendingUp, TrendingDown, Minus, Calendar, Activity, Loader2, AlertCircle, User
} from "lucide-react";
import { api } from "@/lib/api";
import AppLayout from "@/components/AppLayout";
import SecureImage from "@/components/SecureImage";
import { useTranslation } from "react-i18next";

interface Patient {
  id: string;
  first_name: string;
  last_name: string;
}

interface Scan {
  id: string;
  prediction: string;
  confidence: number;
  uncertainty: number | null;
  probabilities: Record<string, number>;
  original_image_url: string;
  heatmap_image_url: string;
  created_at: string;
  processing_time_ms: number;
  below_threshold: boolean;
  patient_id: string | null;
}

const PREDICTION_COLORS: Record<string, string> = {
  glioma: "text-red-400",
  meningioma: "text-orange-400",
  pituitary: "text-yellow-400",
  no_tumor: "text-green-400",
};

const PREDICTION_BG: Record<string, string> = {
  glioma: "bg-red-500/20 border-red-500/30",
  meningioma: "bg-orange-500/20 border-orange-500/30",
  pituitary: "bg-yellow-500/20 border-yellow-500/30",
  no_tumor: "bg-green-500/20 border-green-500/30",
};

function ScanSelector({
  label, scans, selected, onSelect, loading, patientName
}: {
  label: string;
  scans: Scan[];
  selected: Scan | null;
  onSelect: (s: Scan) => void;
  loading: boolean;
  patientName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filtered = scans.filter(s =>
    s.prediction.includes(search.toLowerCase()) ||
    new Date(s.created_at).toLocaleDateString().includes(search)
  );

  return (
    <div className="relative">
      <label className="text-xs font-bold uppercase tracking-wider text-white/40 mb-2 block">{label}</label>
      <button
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center justify-between gap-3 p-4 rounded-xl border transition-all ${
          selected
            ? "bg-white/5 border-cyan-500/40"
            : "bg-white/5 border-white/10 hover:border-white/20"
        }`}
      >
        {selected ? (
          <div className="flex items-center gap-3 text-left min-w-0">
            <span className={`text-sm font-bold capitalize shrink-0 ${PREDICTION_COLORS[selected.prediction]}`}>
              {selected.prediction.replace("_", " ")}
            </span>
            <span className="text-xs text-white/40 shrink-0">{(selected.confidence * 100).toFixed(1)}% conf.</span>
            <span className="text-xs text-white/30 shrink-0">{new Date(selected.created_at).toLocaleDateString()}</span>
            {patientName && (
              <span className="text-xs bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 px-2 py-0.5 rounded-full truncate">
                {patientName}
              </span>
            )}
          </div>
        ) : (
          <span className="text-white/40 text-sm">{loading ? "Loading scans..." : "Select a scan..."}</span>
        )}
        <ChevronDown className={`w-4 h-4 text-white/40 transition-transform shrink-0 ${open ? "rotate-180" : ""}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="absolute top-full mt-2 left-0 right-0 z-50 bg-zinc-900 border border-white/10 rounded-xl shadow-2xl overflow-hidden"
          >
            <div className="p-2 border-b border-white/10">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-white/30" />
                <input
                  autoFocus
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Filter by date or prediction..."
                  className="w-full bg-white/5 rounded-lg pl-8 pr-3 py-2 text-xs text-white outline-none"
                />
              </div>
            </div>
            <div className="max-h-56 overflow-y-auto">
              {loading ? (
                <div className="p-4 text-center"><Loader2 className="w-5 h-5 animate-spin text-cyan-400 mx-auto" /></div>
              ) : filtered.length === 0 ? (
                <div className="p-4 text-center text-sm text-white/40">No scans found</div>
              ) : filtered.map(s => (
                <button
                  key={s.id}
                  onClick={() => { onSelect(s); setOpen(false); setSearch(""); }}
                  className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors text-left"
                >
                  <div className="flex items-center gap-3">
                    <span className={`text-sm font-medium capitalize ${PREDICTION_COLORS[s.prediction]}`}>
                      {s.prediction.replace("_", " ")}
                    </span>
                    {s.below_threshold && <AlertCircle className="w-3.5 h-3.5 text-yellow-500" />}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-white/40">
                    <span>{(s.confidence * 100).toFixed(1)}%</span>
                    <span>{new Date(s.created_at).toLocaleDateString()}</span>
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ConfidenceDelta({ a, b }: { a: number; b: number }) {
  const delta = (b - a) * 100;
  const abs = Math.abs(delta).toFixed(1);
  if (Math.abs(delta) < 0.5) return <span className="flex items-center gap-1 text-white/50"><Minus className="w-3 h-3" /> No change</span>;
  if (delta > 0) return <span className="flex items-center gap-1 text-green-400"><TrendingUp className="w-3 h-3" /> +{abs}%</span>;
  return <span className="flex items-center gap-1 text-red-400"><TrendingDown className="w-3 h-3" /> -{abs}%</span>;
}

export default function ComparePage() {
  const { t } = useTranslation();
  const [allScans, setAllScans] = useState<Scan[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [scanA, setScanA] = useState<Scan | null>(null);
  const [scanB, setScanB] = useState<Scan | null>(null);
  const [showHeatmap, setShowHeatmap] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        // Fetch ALL scans — backend caps limit at 100, so paginate until done
        let page = 1;
        let collected: Scan[] = [];
        while (true) {
          const res = await api.get(`/history?limit=100&page=${page}`);
          const data = res.data;
          const items: Scan[] = data.items || [];
          collected = [...collected, ...items];
          if (collected.length >= (data.total ?? 0) || items.length === 0) break;
          page++;
        }
        setAllScans(collected);

        // Fetch all patients (per_page=200 to avoid default 25 cutoff)
        const pRes = await api.get<Patient[]>("/patients?per_page=200");
        setPatients(pRes.data);
      } catch (e) {
        console.error("Compare page load error:", e);
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  // When patient changes, reset selected scans
  const handlePatientChange = (patientId: string) => {
    setSelectedPatientId(patientId);
    setScanA(null);
    setScanB(null);
  };

  // Filter scans by selected patient — normalise UUIDs to lowercase for safe comparison
  const filteredScans = selectedPatientId
    ? allScans.filter(s => s.patient_id?.toString().toLowerCase() === selectedPatientId.toLowerCase())
    : allScans;

  const selectedPatient = patients.find(p => p.id === selectedPatientId);
  const patientName = selectedPatient
    ? `${selectedPatient.first_name} ${selectedPatient.last_name}`
    : undefined;

  const CLASSES = ["glioma", "meningioma", "pituitary", "no_tumor"];

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold font-syne flex items-center gap-3">
            <Columns className="text-cyan-400" /> {t("Compare Scans")}
          </h1>
          <p className="text-white/60 mt-1">Select a patient, then choose two scans to analyze longitudinal changes and compare AI predictions.</p>
        </div>

        {/* ── Patient Selector ─────────────────────────────────────────────── */}
        <div className={`border rounded-xl p-4 transition-colors ${
          selectedPatientId ? "bg-white/5 border-cyan-500/30" : "bg-white/5 border-white/10"
        }`}>
          <label htmlFor="patient-select" className="text-sm font-semibold mb-2 flex items-center gap-2">
            <User className="w-4 h-4 text-cyan-400" />
            <span className="text-white/70">Select Patient</span>
            {selectedPatientId && (
              <span className="ml-auto text-xs text-cyan-400 flex items-center gap-1">
                ✓ {filteredScans.length} scan{filteredScans.length !== 1 ? "s" : ""} available
              </span>
            )}
          </label>

          {loading ? (
            <div className="flex items-center gap-2 text-white/40 text-sm py-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading patients...
            </div>
          ) : (
            <select
              id="patient-select"
              value={selectedPatientId}
              onChange={e => handlePatientChange(e.target.value)}
              className={`w-full bg-black/50 border rounded-lg px-3 py-2.5 text-white focus:outline-none transition-colors text-sm ${
                selectedPatientId
                  ? "border-cyan-500/40 focus:border-cyan-500"
                  : "border-white/10 focus:border-white/30"
              }`}
            >
              <option value="">— All Scans ({allScans.length} total) —</option>
              {patients.map(p => {
                const scanCount = allScans.filter(s =>
                  s.patient_id?.toString().toLowerCase() === p.id.toString().toLowerCase()
                ).length;
                return (
                  <option key={p.id} value={p.id}>
                    {p.first_name} {p.last_name}{scanCount > 0 ? ` (${scanCount} scan${scanCount !== 1 ? "s" : ""})` : " — no scans"}
                  </option>
                );
              })}
            </select>
          )}

          {selectedPatient && (
            <motion.p
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-2 text-xs text-cyan-400/80"
            >
              Showing scans for <span className="text-cyan-300 font-semibold">{patientName}</span>
              {filteredScans.length === 0 && (
                <span className="text-yellow-400/80 ml-2">— no scans found for this patient</span>
              )}
            </motion.p>
          )}
        </div>

        {/* Scan Selectors */}
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-end">
          <ScanSelector
            label="Scan A (Earlier)"
            scans={filteredScans}
            selected={scanA}
            onSelect={setScanA}
            loading={loading}
            patientName={patientName}
          />
          <div className="flex items-center justify-center pb-1">
            <ArrowRight className="w-5 h-5 text-white/30" />
          </div>
          <ScanSelector
            label="Scan B (Later)"
            scans={filteredScans}
            selected={scanB}
            onSelect={setScanB}
            loading={loading}
            patientName={patientName}
          />
        </div>

        {/* Toggle */}
        {scanA && scanB && (
          <div className="flex gap-2">
            <button
              onClick={() => setShowHeatmap(false)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${!showHeatmap ? "bg-cyan-500 text-black" : "bg-white/10 text-white/60 hover:text-white"}`}
            >
              Original MRI
            </button>
            <button
              onClick={() => setShowHeatmap(true)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${showHeatmap ? "bg-cyan-500 text-black" : "bg-white/10 text-white/60 hover:text-white"}`}
            >
              Grad-CAM Heatmap
            </button>
          </div>
        )}

        {scanA && scanB ? (
          <AnimatePresence mode="wait">
            <motion.div key="compare" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              {/* Patient banner */}
              {selectedPatient && (
                <div className="flex items-center gap-3 bg-cyan-500/10 border border-cyan-500/20 rounded-xl px-4 py-3">
                  <User className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span className="text-sm text-cyan-300 font-medium">
                    Comparing scans for <span className="text-white font-bold">{patientName}</span>
                  </span>
                </div>
              )}

              {/* Side-by-side images */}
              <div className="grid grid-cols-2 gap-4">
                {[{ scan: scanA, label: "Scan A (Earlier)" }, { scan: scanB, label: "Scan B (Later)" }].map(({ scan, label }) => (
                  <div key={scan.id} className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                    <div className="p-4 border-b border-white/10 flex justify-between items-center">
                      <span className="font-bold text-sm">{label}</span>
                      <div className="flex items-center gap-2 text-xs text-white/50">
                        <Calendar className="w-3.5 h-3.5" />
                        {new Date(scan.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                      </div>
                    </div>
                    <div className="aspect-square bg-black relative">
                      <SecureImage
                        src={showHeatmap ? scan.heatmap_image_url : scan.original_image_url}
                        alt={label}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className={`m-4 p-3 rounded-xl border ${PREDICTION_BG[scan.prediction]}`}>
                      <p className={`text-lg font-bold capitalize ${PREDICTION_COLORS[scan.prediction]}`}>
                        {scan.prediction.replace("_", " ")}
                      </p>
                      <div className="mt-2 space-y-1">
                        {CLASSES.map(cls => (
                          <div key={cls} className="flex items-center gap-2">
                            <span className="text-[10px] text-white/40 w-20 capitalize truncate">{cls.replace("_", " ")}</span>
                            <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-cyan-500 rounded-full"
                                style={{ width: `${((scan.probabilities[cls] || 0) * 100).toFixed(1)}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-white/50 w-10 text-right">
                              {((scan.probabilities[cls] || 0) * 100).toFixed(1)}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Delta Summary Table */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-5">
                <h3 className="font-syne font-bold text-lg mb-4 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-cyan-400" /> Comparison Summary
                  {selectedPatient && (
                    <span className="ml-auto text-xs font-normal text-white/40 flex items-center gap-1">
                      <User className="w-3 h-3" /> {patientName}
                    </span>
                  )}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Prediction Change */}
                  <div className="bg-white/5 rounded-xl p-4">
                    <p className="text-xs text-white/40 uppercase tracking-wider mb-2">Prediction</p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`font-bold capitalize text-sm ${PREDICTION_COLORS[scanA.prediction]}`}>
                        {scanA.prediction.replace("_", " ")}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-white/30" />
                      <span className={`font-bold capitalize text-sm ${PREDICTION_COLORS[scanB.prediction]}`}>
                        {scanB.prediction.replace("_", " ")}
                      </span>
                    </div>
                    {scanA.prediction !== scanB.prediction ? (
                      <p className="text-xs text-yellow-400 mt-2">⚠️ Prediction changed</p>
                    ) : (
                      <p className="text-xs text-green-400 mt-2">✅ Prediction consistent</p>
                    )}
                  </div>
                  {/* Confidence Change */}
                  <div className="bg-white/5 rounded-xl p-4">
                    <p className="text-xs text-white/40 uppercase tracking-wider mb-2">AI Confidence</p>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">{(scanA.confidence * 100).toFixed(1)}%</span>
                      <ArrowRight className="w-3.5 h-3.5 text-white/30" />
                      <span className="text-sm font-bold">{(scanB.confidence * 100).toFixed(1)}%</span>
                    </div>
                    <div className="mt-2 text-xs">
                      <ConfidenceDelta a={scanA.confidence} b={scanB.confidence} />
                    </div>
                  </div>
                  {/* Time Gap */}
                  <div className="bg-white/5 rounded-xl p-4">
                    <p className="text-xs text-white/40 uppercase tracking-wider mb-2">Time Between Scans</p>
                    <p className="text-sm font-bold">
                      {Math.round((new Date(scanB.created_at).getTime() - new Date(scanA.created_at).getTime()) / (1000 * 60 * 60 * 24))} days
                    </p>
                    <p className="text-xs text-white/40 mt-2">
                      {new Date(scanA.created_at).toLocaleDateString()} → {new Date(scanB.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                {/* Per-class delta */}
                <div className="mt-5">
                  <p className="text-xs text-white/40 uppercase tracking-wider mb-3">Probability Change per Class</p>
                  <div className="space-y-3">
                    {CLASSES.map(cls => {
                      const pA = (scanA.probabilities[cls] || 0) * 100;
                      const pB = (scanB.probabilities[cls] || 0) * 100;
                      const delta = pB - pA;
                      return (
                        <div key={cls} className="flex items-center gap-3">
                          <span className="text-xs text-white/50 w-24 capitalize">{cls.replace("_", " ")}</span>
                          <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden relative">
                            <div className="h-full bg-white/20 rounded-full" style={{ width: `${pA}%` }} />
                          </div>
                          <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden relative">
                            <div className="h-full bg-cyan-500 rounded-full" style={{ width: `${pB}%` }} />
                          </div>
                          <span className={`text-xs w-14 text-right font-medium ${delta > 1 ? "text-red-400" : delta < -1 ? "text-green-400" : "text-white/40"}`}>
                            {delta > 0 ? "+" : ""}{delta.toFixed(1)}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex gap-4 mt-3 text-xs text-white/40">
                    <span className="flex items-center gap-1.5"><span className="w-3 h-1.5 bg-white/20 rounded-full inline-block" /> Scan A</span>
                    <span className="flex items-center gap-1.5"><span className="w-3 h-1.5 bg-cyan-500 rounded-full inline-block" /> Scan B</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        ) : (
          <div className="bg-white/5 border border-white/10 rounded-2xl p-16 flex flex-col items-center justify-center text-center">
            <BrainCircuit className="w-16 h-16 text-white/10 mb-5" />
            <h3 className="text-xl font-bold text-white/50 mb-2">
              {selectedPatientId ? "Now Select Two Scans" : "Start by Selecting a Patient"}
            </h3>
            <p className="text-white/30 text-sm max-w-sm">
              {selectedPatientId
                ? `Choose two scans for ${patientName} to see a side-by-side comparison and statistical delta analysis.`
                : "Pick a patient above to filter their scans, then select Scan A and Scan B to compare longitudinal progression."}
            </p>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
