"use client";
import AppLayout from "@/components/AppLayout";
import { FileText, Download, Search, Filter } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";

interface Report {
  id: string;
  report_number: string;
  created_at: string;
  pdf_url: string;
  scan?: {
    prediction: string;
    patient_id: string | null;
  };
}

export default function ReportsPage() {
  const { t } = useTranslation();
  const [reports, setReports] = useState<Report[]>([]);
  const [patients, setPatients] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    // Fetch reports and patients in parallel
    Promise.all([
      api.get("/reports"),
      api.get("/patients?per_page=100").catch(() => ({ data: [] }))
    ])
      .then(([reportsRes, patientsRes]) => {
        console.log("Reports loaded:", reportsRes.data.items);
        console.log("Patients loaded:", patientsRes.data);
        setReports(reportsRes.data.items || []);
        
        const patientMap: Record<string, string> = {};
        if (Array.isArray(patientsRes.data)) {
          patientsRes.data.forEach((p: any) => {
            patientMap[p.id] = `${p.first_name} ${p.last_name}`;
          });
        }
        console.log("Mapped Patient dictionary:", patientMap);
        setPatients(patientMap);
        setLoading(false);
      })
      .catch(err => {
        console.error("Failed to fetch reports/patients data:", err);
        setLoading(false);
      });
  }, []);

  const handleDownload = async (reportId: string, reportNo: string) => {
    try {
      const downloadRes = await api.get(`/reports/${reportId}/download`, { responseType: 'blob' });
      const blob = new Blob([downloadRes.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Report_${reportNo}.pdf`;
      link.click();
    } catch (e) {
      console.error("Failed to download PDF", e);
      alert("Failed to download PDF report.");
    }
  };

  const filteredReports = reports.filter(r => 
    r.report_number.toLowerCase().includes(search.toLowerCase()) ||
    (r.scan?.prediction || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="mb-6">
          <h1 className="text-3xl font-bold font-syne flex items-center gap-3">
            <FileText className="text-cyan-400" /> {t("Clinical Reports")}
          </h1>
          <p className="text-white/60 mt-2">Manage and download all generated PDF reports.</p>
        </header>

        <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-white/10 flex gap-4">
             <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-3 text-white/40" />
                <input 
                  type="text" 
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by report number or tumor type..." 
                  className="w-full bg-white/5 border border-white/10 rounded-lg py-2 pl-10 pr-4 text-sm text-white outline-none focus:border-cyan-500" 
                />
             </div>
             <button className="px-4 py-2 bg-white/5 border border-white/10 rounded-lg flex items-center gap-2 hover:bg-white/10"><Filter className="w-4 h-4"/> Filter</button>
          </div>
          <table className="w-full text-left">
            <thead>
              <tr className="bg-white/5 text-xs uppercase text-white/50 border-b border-white/10">
                <th className="p-4 font-medium">Report No</th>
                <th className="p-4 font-medium">Patient</th>
                <th className="p-4 font-medium">Date Generated</th>
                <th className="p-4 font-medium">Tumor Type</th>
                <th className="p-4 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-white/50">Loading reports...</td>
                </tr>
              ) : filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-white/50">No reports found.</td>
                </tr>
              ) : filteredReports.map(r => (
                <tr key={r.id} className="hover:bg-white/[0.02]">
                  <td className="p-4 font-mono text-xs text-white/70">{r.report_number}</td>
                  <td className="p-4 font-medium">{r.scan?.patient_id && patients[r.scan.patient_id] ? patients[r.scan.patient_id] : (r.scan?.patient_id ? "Linked Patient" : "Anonymous Patient")}</td>
                  <td className="p-4 text-white/70">{new Date(r.created_at).toLocaleDateString()}</td>
                  <td className="p-4"><span className="bg-white/10 px-2 py-1 rounded text-xs capitalize">{(r.scan?.prediction || "Unknown").replace('_', ' ')}</span></td>
                  <td className="p-4 text-right">
                    <button onClick={() => handleDownload(r.id, r.report_number)} className="text-cyan-400 hover:text-cyan-300 p-2 hover:bg-cyan-400/10 rounded-lg transition-colors"><Download className="w-4 h-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
