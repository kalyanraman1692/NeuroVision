"use client";

import { useState, useEffect, useRef } from "react";
import { 
  FileText, UploadCloud, Download, Trash2, CheckCircle2, AlertTriangle, ShieldCheck, Loader2
} from "lucide-react";
import { api } from "@/lib/api";

interface Document {
  id: string;
  file_name: string;
  file_url: string;
  file_size: number;
  doc_type: string;
  expiry_date: string | null;
  created_at: string;
}

export default function DocumentsTab({ patientId }: { patientId: string }) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Upload State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [docType, setDocType] = useState("report");
  const [expiryDate, setExpiryDate] = useState("");

  const fetchDocuments = async () => {
    try {
      const res = await api.get(`/patients/${patientId}/documents`);
      setDocuments(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, [patientId]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("doc_type", docType);
    if (expiryDate) formData.append("expiry_date", expiryDate);

    try {
      await api.post(`/patients/${patientId}/documents`, formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      if (fileInputRef.current) fileInputRef.current.value = '';
      setExpiryDate("");
      fetchDocuments();
    } catch (err) {
      alert("Failed to upload document");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (docId: string) => {
    if (!confirm("Are you sure you want to delete this document?")) return;
    try {
      await api.delete(`/patients/${patientId}/documents/${docId}`);
      fetchDocuments();
    } catch (err) {
      alert("Failed to delete document");
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  const isExpiringSoon = (dateStr: string | null) => {
    if (!dateStr) return false;
    const expiry = new Date(dateStr).getTime();
    const now = new Date().getTime();
    const daysLeft = (expiry - now) / (1000 * 60 * 60 * 24);
    return daysLeft > 0 && daysLeft <= 30;
  };

  const isExpired = (dateStr: string | null) => {
    if (!dateStr) return false;
    return new Date(dateStr).getTime() < new Date().getTime();
  };

  const hasConsent = documents.some(d => d.doc_type === "consent" && !isExpired(d.expiry_date));

  return (
    <div className="space-y-6">

      {/* Header & Upload Section */}
      <div className="flex flex-col md:flex-row gap-6">
        
        {/* Consent Badge */}
        <div className="md:w-1/3 flex flex-col justify-center bg-white/5 border border-white/10 rounded-2xl p-6">
          <div className="flex items-start gap-4">
            <div className={`p-3 rounded-full ${hasConsent ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}`}>
              {hasConsent ? <ShieldCheck className="w-8 h-8" /> : <AlertTriangle className="w-8 h-8" />}
            </div>
            <div>
              <h3 className={`font-bold text-lg ${hasConsent ? "text-green-400" : "text-red-400"}`}>
                {hasConsent ? "Consent Obtained" : "Missing Consent"}
              </h3>
              <p className="text-white/50 text-sm leading-relaxed mt-1">
                {hasConsent 
                  ? "Active informed consent on file for AI processing. GDPR Article 9 compliant." 
                  : "No valid consent form on file. Please upload an active consent form before processing AI scans."}
              </p>
            </div>
          </div>
        </div>

        {/* Upload Form */}
        <div className="md:w-2/3 bg-white/5 border border-white/10 rounded-2xl p-6 flex flex-col sm:flex-row items-center gap-4">
          <div className="flex-1 w-full space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-white/50 mb-1">Document Type</label>
                <select value={docType} onChange={e => setDocType(e.target.value)} className="w-full bg-black/50 border border-white/10 rounded-lg p-2 text-sm focus:border-cyan-500 outline-none">
                  <option value="report">Previous Scan Report</option>
                  <option value="lab">Lab Result</option>
                  <option value="consent">Informed Consent Form</option>
                  <option value="referral">Referral Letter</option>
                  <option value="surgical">Surgical History</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-white/50 mb-1">Expiry Date (Optional)</label>
                <input type="date" value={expiryDate} onChange={e => setExpiryDate(e.target.value)} className="w-full bg-black/50 border border-white/10 rounded-lg p-2 text-sm focus:border-cyan-500 outline-none [color-scheme:dark]" />
              </div>
            </div>
          </div>
          <div className="shrink-0 w-full sm:w-auto">
            <input type="file" ref={fileInputRef} onChange={handleUpload} className="hidden" />
            <button 
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="w-full sm:w-auto bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-black font-bold py-3 px-6 rounded-xl flex items-center justify-center gap-2 transition-colors mt-1 sm:mt-5"
            >
              {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <><UploadCloud className="w-5 h-5" /> Upload File</>}
            </button>
          </div>
        </div>
      </div>

      {/* Document List */}
      <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-cyan-400" /></div>
        ) : documents.length === 0 ? (
          <div className="p-12 text-center text-white/40">
            <FileText className="w-12 h-12 text-white/20 mx-auto mb-4" />
            <p>No documents uploaded yet.</p>
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-white/5 text-white/50 uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="px-6 py-4">File Name</th>
                <th className="px-6 py-4">Type</th>
                <th className="px-6 py-4">Size</th>
                <th className="px-6 py-4">Upload Date</th>
                <th className="px-6 py-4">Expiry</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {documents.map(doc => (
                <tr key={doc.id} className="hover:bg-white/5 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 font-medium text-white">
                      <FileText className="w-4 h-4 text-cyan-400" /> {doc.file_name}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="capitalize text-white/80">{doc.doc_type}</span>
                  </td>
                  <td className="px-6 py-4 text-white/50 text-xs font-mono">{formatSize(doc.file_size)}</td>
                  <td className="px-6 py-4 text-white/60">{new Date(doc.created_at).toLocaleDateString()}</td>
                  <td className="px-6 py-4">
                    {doc.expiry_date ? (
                      isExpired(doc.expiry_date) ? (
                         <span className="px-2 py-0.5 bg-red-500/20 text-red-400 border border-red-500/30 rounded text-[10px] uppercase font-bold flex items-center gap-1 w-max">
                           <AlertTriangle className="w-3 h-3" /> Expired
                         </span>
                      ) : isExpiringSoon(doc.expiry_date) ? (
                         <span className="px-2 py-0.5 bg-yellow-500/20 text-yellow-500 border border-yellow-500/30 rounded text-[10px] uppercase font-bold flex items-center gap-1 w-max">
                           <AlertTriangle className="w-3 h-3" /> Expiring Soon
                         </span>
                      ) : (
                         <span className="text-white/60 text-xs">{new Date(doc.expiry_date).toLocaleDateString()}</span>
                      )
                    ) : (
                      <span className="text-white/30 text-xs italic">No expiry</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right space-x-2">
                    <a href={api.defaults.baseURL?.replace('/api/v1', '') + doc.file_url} download target="_blank" rel="noopener noreferrer" className="inline-block p-2 hover:bg-cyan-500/20 text-cyan-400 rounded-lg transition-colors">
                      <Download className="w-4 h-4" />
                    </a>
                    <button onClick={() => handleDelete(doc.id)} className="p-2 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

    </div>
  );
}
