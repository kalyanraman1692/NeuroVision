"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { 
  FileImage, Upload, Download, Eye, Trash2, TrendingUp, 
  SplitSquareHorizontal, ChevronRight, Activity, Calendar, ShieldAlert, Loader2
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "@/lib/api";
import SecureImage from "@/components/SecureImage";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { useRouter } from "next/navigation";

interface Scan {
  id: string;
  created_at: string;
  prediction: string;
  confidence: number;
  original_image_url: string;
  heatmap_image_url: string;
  model_version: string;
}

export default function ScansTab({ patientId }: { patientId: string }) {
  const router = useRouter();
  const { t } = useTranslation();
  const [scans, setScans] = useState<Scan[]>([]);
  const [loading, setLoading] = useState(true);
  const [compareMode, setCompareMode] = useState(false);
  const [compareScans, setCompareScans] = useState<[Scan | null, Scan | null]>([null, null]);

  const [downloadingScanId, setDownloadingScanId] = useState<string | null>(null);

  useEffect(() => {
    async function fetchScans() {
      try {
        const res = await api.get(`/patients/${patientId}/scans`);
        setScans(res.data);
      } catch (err) {
        console.error("Failed to load scans", err);
      } finally {
        setLoading(false);
      }
    }
    fetchScans();
  }, [patientId]);

  const handleDownloadReport = async (scanId: string) => {
    setDownloadingScanId(scanId);
    try {
      // Step 1: Generate or retrieve report
      const res = await api.post(`/reports/${scanId}`);
      // Step 2: Download the PDF blob
      const downloadRes = await api.get(`/reports/${res.data.id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([downloadRes.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `Report_${scanId}.pdf`;
      link.click();
    } catch (e) {
      alert("Failed to download PDF report. It may take up to 30 seconds to generate.");
    } finally {
      setDownloadingScanId(null);
    }
  };

  const handleUploadScan = () => {
    // Navigate to scan queue, but we could pass a ?patient_id= parameter
    // so the queue pre-selects the patient.
    router.push(`/scan-queue?patient_id=${patientId}`);
  };

  if (loading) return <div className="p-8 text-center"><div className="w-6 h-6 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto" /></div>;

  const chartData = [...scans].reverse().map(scan => ({
    date: new Date(scan.created_at).toLocaleDateString(),
    confidence: scan.prediction !== "no_tumor" ? parseFloat((scan.confidence * 100).toFixed(1)) : 0,
    rawPrediction: scan.prediction
  }));

  const latestScan = scans[0];

  const PRED_COLORS: Record<string, string> = {
    glioma: "text-red-400 bg-red-500/10 border-red-500/30",
    meningioma: "text-orange-400 bg-orange-500/10 border-orange-500/30",
    pituitary: "text-yellow-400 bg-yellow-500/10 border-yellow-500/30",
    no_tumor: "text-green-400 bg-green-500/10 border-green-500/30",
  };

  return (
    <div className="space-y-6">
      
      {/* Top Action Bar */}
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold font-syne flex items-center gap-2">
          <FileImage className="text-cyan-400" /> MRI Scans & Progression
        </h2>
        <div className="flex gap-3">
          <button 
            onClick={() => setCompareMode(!compareMode)}
            className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors border ${
              compareMode ? "bg-purple-500/20 text-purple-400 border-purple-500/50" : "bg-white/5 border-white/10 hover:bg-white/10"
            }`}
          >
            <SplitSquareHorizontal className="w-4 h-4" /> 
            {compareMode ? t("Exit Compare Mode") : t("Compare Scans")}
          </button>
          <button 
            onClick={handleUploadScan}
            className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-black rounded-lg text-sm font-bold flex items-center gap-2 transition-colors"
          >
            <Upload className="w-4 h-4" /> {t("Upload New Scan")}
          </button>
        </div>
      </div>

      {/* Compare Mode UI */}
      {compareMode && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="bg-purple-900/10 border border-purple-500/30 rounded-2xl p-6">
          <h3 className="font-bold text-purple-400 mb-4 flex items-center gap-2"><SplitSquareHorizontal className="w-4 h-4" /> Select two scans to compare</h3>
          <div className="grid grid-cols-2 gap-6">
            {[0, 1].map((idx) => (
              <div key={idx} className="space-y-3">
                <select 
                  className="w-full bg-black/50 border border-white/10 rounded-lg p-2 text-sm focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none"
                  onChange={(e) => {
                    const newCompare = [...compareScans] as [Scan | null, Scan | null];
                    newCompare[idx] = scans.find(s => s.id === e.target.value) || null;
                    setCompareScans(newCompare);
                  }}
                >
                  <option value="">Select Scan...</option>
                  {scans.map(s => (
                    <option key={s.id} value={s.id}>{new Date(s.created_at).toLocaleDateString()} - {s.prediction.replace("_", " ").toUpperCase()}</option>
                  ))}
                </select>
                {compareScans[idx] && (
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                    <div className="flex justify-between items-start mb-3">
                      <span className={`px-2 py-1 rounded text-xs font-bold border ${PRED_COLORS[compareScans[idx]!.prediction]}`}>
                        {compareScans[idx]!.prediction.replace("_", " ").toUpperCase()}
                      </span>
                      <span className="text-xs text-white/50">{(compareScans[idx]!.confidence * 100).toFixed(1)}% Conf</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                       <SecureImage src={compareScans[idx]!.original_image_url} alt="MRI" className="rounded aspect-square object-cover" />
                       <SecureImage src={compareScans[idx]!.heatmap_image_url} alt="Heatmap" className="rounded aspect-square object-cover" />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {scans.length > 0 && !compareMode && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Latest Scan Summary */}
          <div className="md:col-span-1 bg-white/5 border border-white/10 rounded-2xl p-6 relative overflow-hidden">
             <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none text-cyan-400">
               <Activity className="w-32 h-32" />
             </div>
             <h3 className="text-sm font-bold text-white/40 uppercase tracking-wider mb-4">Latest Scan Result</h3>
             <div className="flex gap-4">
               <div className="w-24 h-24 rounded-xl overflow-hidden shrink-0 border border-white/10">
                 <SecureImage src={latestScan.heatmap_image_url} alt="Heatmap" className="w-full h-full object-cover" />
               </div>
               <div>
                 <p className="text-xs text-white/50 mb-1 flex items-center gap-1"><Calendar className="w-3 h-3" /> {new Date(latestScan.created_at).toLocaleDateString()}</p>
                 <p className={`font-bold capitalize mb-1 ${
                   latestScan.prediction === "no_tumor" ? "text-green-400" : "text-red-400"
                 }`}>
                   {latestScan.prediction.replace("_", " ")}
                 </p>
                 <p className="text-sm font-mono bg-white/5 px-2 py-0.5 rounded inline-block text-cyan-400 border border-cyan-500/20">
                   {(latestScan.confidence * 100).toFixed(1)}% Conf
                 </p>
               </div>
             </div>
          </div>

          {/* Progression Chart */}
          <div className="md:col-span-2 bg-white/5 border border-white/10 rounded-2xl p-6">
             <h3 className="text-sm font-bold text-white/40 uppercase tracking-wider mb-4 flex items-center gap-2">
               <TrendingUp className="w-4 h-4" /> Tumor Progression Trend
             </h3>
             <div className="h-32 w-full">
               {scans.length > 1 ? (
                 <ResponsiveContainer width="100%" height="100%">
                   <LineChart data={chartData}>
                     <XAxis dataKey="date" stroke="#ffffff40" fontSize={10} tickLine={false} axisLine={false} />
                     <YAxis hide domain={[0, 100]} />
                     <Tooltip 
                       contentStyle={{ backgroundColor: "#18181b", border: "1px solid #3f3f46", borderRadius: "8px", fontSize: "12px" }}
                       formatter={(value: any) => [`${value}%`, "Confidence"]}
                       labelStyle={{ color: "#a1a1aa", marginBottom: "4px" }}
                     />
                     <Line type="monotone" dataKey="confidence" stroke="#22d3ee" strokeWidth={3} dot={{ fill: "#22d3ee", strokeWidth: 2, r: 4 }} activeDot={{ r: 6 }} />
                   </LineChart>
                 </ResponsiveContainer>
               ) : (
                 <div className="h-full flex items-center justify-center text-white/30 text-sm">Need at least 2 scans to show progression trend.</div>
               )}
             </div>
          </div>
        </div>
      )}

      {/* Scans Table */}
      <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
        {scans.length === 0 ? (
          <div className="p-12 text-center">
            <FileImage className="w-12 h-12 text-white/20 mx-auto mb-3" />
            <p className="text-white/50">No MRI scans on record.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-white/5 text-white/50 uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="px-6 py-4">Scan Date</th>
                  <th className="px-6 py-4">Detected Findings</th>
                  <th className="px-6 py-4">AI Confidence</th>
                  <th className="px-6 py-4">Model Version</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {scans.map(scan => (
                  <tr key={scan.id} className="hover:bg-white/5 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      {new Date(scan.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded text-xs font-bold border ${PRED_COLORS[scan.prediction]}`}>
                        {scan.prediction.replace("_", " ").toUpperCase()}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono text-white/80">
                      {(scan.confidence * 100).toFixed(1)}%
                    </td>
                    <td className="px-6 py-4 text-white/40 text-xs font-mono">
                      {scan.model_version || "v1.0.0"}
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <button 
                        onClick={() => handleDownloadReport(scan.id)} 
                        disabled={downloadingScanId === scan.id}
                        className="p-2 hover:bg-cyan-500/20 text-cyan-400 rounded-lg transition-colors disabled:opacity-50" 
                        title="Download Report"
                      >
                        {downloadingScanId === scan.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                      </button>
                      <button className="p-2 hover:bg-white/10 text-white/60 rounded-lg transition-colors" title="View Full Screen">
                        <Eye className="w-4 h-4" />
                      </button>
                      <button className="p-2 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors" title="Delete Scan">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
