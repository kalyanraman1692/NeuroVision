"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { Clock, Trash2, Download, AlertCircle } from "lucide-react";
import { api } from "@/lib/api";
import AppLayout from "@/components/AppLayout";

interface HistoryScan {
  id: string;
  patient_id: string | null;
  created_at: string;
  prediction: string;
  confidence: number;
}

export default function HistoryPage() {
  const [history, setHistory] = useState<HistoryScan[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const url = filter !== "all" ? `/history?prediction=${filter}` : `/history`;
      const res = await api.get<{ items: HistoryScan[] }>(url);
      setHistory(res.data.items);
    } catch {
      console.error("Failed to fetch history");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void fetchHistory();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchHistory]);

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this scan?")) return;
    try {
      await api.delete(`/history/${id}`);
      void fetchHistory();
    } catch {
      console.error("Failed to delete");
    }
  };

  const handleDownloadPDF = async (scanId: string, patientId: string | null) => {
    try {
      const res = await api.post(`/reports/${scanId}?patient_id=${patientId ?? ''}`);
      const reportId = res.data.id;
      const downloadRes = await api.get(`/reports/${reportId}/download`, { responseType: 'blob' });
      const blob = new Blob([downloadRes.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Report_${res.data.report_number}.pdf`;
      link.click();
    } catch (e) {
      console.error("Failed to download PDF", e);
      alert("Failed to generate PDF report.");
    }
  };

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-3">
                <Clock className="text-cyan-400" /> Scan History
              </h1>
              <p className="text-white/60 mt-1">Review past MRI scan predictions</p>
            </div>
            <select 
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-lg p-2 text-white focus:border-cyan-500 outline-none"
            >
              <option value="all">All Predictions</option>
              <option value="glioma">Glioma</option>
              <option value="meningioma">Meningioma</option>
              <option value="pituitary">Pituitary</option>
              <option value="no_tumor">No Tumor</option>
            </select>
          </div>

          <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-white/5 border-b border-white/10 text-sm uppercase text-white/60">
                    <th className="p-4 font-medium">Date</th>
                    <th className="p-4 font-medium">Prediction</th>
                    <th className="p-4 font-medium">Confidence</th>
                    <th className="p-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {loading ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-white/50">Loading history...</td>
                    </tr>
                  ) : history.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-white/50">No scan history found.</td>
                    </tr>
                  ) : (
                    history.map((scan) => (
                      <motion.tr 
                        key={scan.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="p-4 text-white/80">
                          {new Date(scan.created_at).toLocaleDateString()} {new Date(scan.created_at).toLocaleTimeString()}
                        </td>
                        <td className="p-4 capitalize font-medium flex items-center gap-2">
                          {scan.prediction.replace('_', ' ')}
                          {scan.confidence < 0.7 && (
                            <span className="inline-flex shrink-0" title="Low Confidence">
                              <AlertCircle className="w-4 h-4 text-yellow-500" aria-hidden />
                            </span>
                          )}
                        </td>
                        <td className="p-4">
                          <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                            scan.prediction === 'no_tumor' ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger'
                          }`}>
                            {(scan.confidence * 100).toFixed(1)}%
                          </span>
                        </td>
                        <td className="p-4 flex items-center justify-end gap-2">
                          <button 
                            onClick={() => handleDownloadPDF(scan.id, scan.patient_id)}
                            className="p-2 hover:bg-white/10 rounded-lg transition-colors text-white/60 hover:text-white"
                            title="Download PDF"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => handleDelete(scan.id)}
                            className="p-2 hover:bg-red-500/20 rounded-lg transition-colors text-white/60 hover:text-red-400"
                            title="Delete Scan"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </motion.tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
    </AppLayout>
  );
}
