"use client";

import { useState, useEffect, useCallback, useRef, DragEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Users, Plus, Search, Loader2, UploadCloud, X, FileText, CheckCircle2, 
  AlertCircle, Download, LayoutList, KanbanSquare, SlidersHorizontal, ChevronLeft, ChevronRight, ChevronDown
} from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/api";
import AppLayout from "@/components/AppLayout";
import { useRouter } from "next/navigation";

interface Patient {
  id: string;
  patient_number: string | null;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: string;
  status: string;
  blood_group: string | null;
  created_at: string | null;
}

type ViewMode = "list" | "kanban";

export default function PatientsPage() {
  const router = useRouter();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  
  // List feature states
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [genderFilter, setGenderFilter] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [totalCount, setTotalCount] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  
  // Bulk actions
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);

  // New patient form state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("male");
  const [medicalHistory, setMedicalHistory] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitLoading, setSubmitLoading] = useState(false);

  // CSV upload state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [csvLoading, setCsvLoading] = useState(false);
  const [uploadResult, setUploadResult] = useState<{success: number, error: number, errors: string[]} | null>(null);

  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const queryParams = new URLSearchParams({
        search,
        sort,
        page: page.toString(),
        per_page: perPage.toString()
      });
      if (statusFilter) queryParams.append("status", statusFilter);
      if (genderFilter) queryParams.append("gender", genderFilter);

      const [res, countRes] = await Promise.all([
        api.get<Patient[]>(`/patients?${queryParams.toString()}`),
        api.get<{total: number}>(`/patients/count`)
      ]);
      setPatients(res.data);
      setTotalCount(countRes.data.total);
    } catch (err: any) {
      const msg = err?.response?.data?.detail || err?.message || "Failed to load patients";
      setFetchError(msg);
      console.error("Failed to load patients", err);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, genderFilter, sort, page, perPage]);

  // Debounced search
  useEffect(() => {
    const id = window.setTimeout(() => {
      void fetchPatients();
    }, 300);
    return () => clearTimeout(id);
  }, [fetchPatients]);

  const toggleSelection = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedIds(newSet);
  };

  const toggleAll = () => {
    if (selectedIds.size === patients.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(patients.map(p => p.id)));
  };

  // CSV Drag and Drop
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); setIsDragOver(true); };
  const handleDragLeave = () => setIsDragOver(false);
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.name.endsWith(".csv")) {
      setCsvFile(file);
      setUploadResult(null);
    }
  };

  const handleUploadCSV = async () => {
    if (!csvFile) return;
    setCsvLoading(true);
    setUploadResult(null);
    const formData = new FormData();
    formData.append("file", csvFile);
    try {
      const res = await api.post("/patients/upload-csv", formData, { headers: { "Content-Type": "multipart/form-data" } });
      setUploadResult({ success: res.data.success_count, error: res.data.error_count, errors: res.data.errors });
      setCsvFile(null);
      fetchPatients();
    } catch (err: any) {
      setUploadResult({ success: 0, error: 1, errors: [err.response?.data?.detail || err.message] });
    } finally {
      setCsvLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitLoading(true);
    try {
      await api.post("/patients", {
        first_name: firstName, last_name: lastName, date_of_birth: dob,
        gender, medical_history: medicalHistory, email: email || undefined, password: password || undefined
      });
      setIsModalOpen(false);
      fetchPatients();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitLoading(false);
    }
  };

  const STATUS_COLORS: Record<string, string> = {
    active: "bg-green-500/20 text-green-400 border-green-500/30",
    under_treatment: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    in_remission: "bg-purple-500/20 text-purple-400 border-purple-500/30",
    discharged: "bg-white/10 text-white/60 border-white/20",
    lost_to_follow_up: "bg-red-500/20 text-red-400 border-red-500/30"
  };

  const KANBAN_COLUMNS = ["active", "under_treatment", "in_remission", "discharged"];

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Users className="text-cyan-400" /> Clinical Patient Management
            </h1>
            <p className="text-white/60 mt-1">Manage profiles, track treatment statuses, and perform bulk actions.</p>
          </div>
          <div className="flex gap-3">
            <button 
              onClick={() => { setIsCsvModalOpen(true); setUploadResult(null); setCsvFile(null); }}
              className="bg-white/10 hover:bg-white/20 text-white font-medium py-2 px-4 rounded-lg flex items-center gap-2 transition-colors text-sm"
            >
              <UploadCloud className="w-4 h-4" /> Import CSV
            </button>
            <button 
              onClick={() => setIsModalOpen(true)}
              className="bg-cyan-500 hover:bg-cyan-400 text-black font-bold py-2 px-4 rounded-lg flex items-center gap-2 transition-colors text-sm"
            >
              <Plus className="w-4 h-4" /> New Patient
            </button>
          </div>
        </div>

        {/* Toolbar: Search, Filters, View Toggles */}
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col lg:flex-row gap-4 items-center justify-between">
          <div className="flex flex-1 w-full gap-4 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
              <input 
                type="text" 
                placeholder="Search by name or NV-ID..." 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-black/50 border border-white/10 rounded-lg py-2 pl-10 pr-4 text-sm focus:ring-1 focus:ring-cyan-500 outline-none"
              />
            </div>
            <select 
              value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-sm outline-none"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="under_treatment">Under Treatment</option>
              <option value="in_remission">In Remission</option>
              <option value="discharged">Discharged</option>
            </select>
            <select 
              value={genderFilter} onChange={(e) => setGenderFilter(e.target.value)}
              className="bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-sm outline-none"
            >
              <option value="">All Genders</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
            <select 
              value={sort} onChange={(e) => setSort(e.target.value)}
              className="bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-sm outline-none"
            >
              <option value="newest">Most Recently Added</option>
              <option value="name">Name (A-Z)</option>
            </select>
          </div>

          <div className="flex bg-black/50 border border-white/10 rounded-lg p-1 shrink-0">
            <button onClick={() => setViewMode("list")} className={`p-2 rounded-md transition-colors ${viewMode === "list" ? "bg-cyan-500/20 text-cyan-400" : "text-white/40 hover:text-white"}`}>
              <LayoutList className="w-4 h-4" />
            </button>
            <button onClick={() => setViewMode("kanban")} className={`p-2 rounded-md transition-colors ${viewMode === "kanban" ? "bg-cyan-500/20 text-cyan-400" : "text-white/40 hover:text-white"}`}>
              <KanbanSquare className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bulk Actions */}
        <AnimatePresence>
          {selectedIds.size > 0 && (
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} 
              className="bg-cyan-900/20 border border-cyan-500/30 rounded-xl p-3 flex justify-between items-center"
            >
              <span className="text-sm font-bold text-cyan-400 pl-2">{selectedIds.size} patients selected</span>
              <div className="flex gap-2">
                <button className="px-3 py-1.5 text-xs font-bold bg-white/10 hover:bg-white/20 rounded-lg transition-colors flex items-center gap-1">
                  <Download className="w-3 h-3" /> Export CSV
                </button>
                <button className="px-3 py-1.5 text-xs font-bold bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg transition-colors">
                  Archive Selected
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Error State */}
        {fetchError && !loading && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-6 flex flex-col items-center gap-3 text-center">
            <AlertCircle className="w-8 h-8 text-red-400" />
            <div>
              <p className="text-red-400 font-semibold">Failed to load patients</p>
              <p className="text-white/50 text-sm mt-1">{fetchError}</p>
            </div>
            <button onClick={() => fetchPatients()} className="mt-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm font-medium transition-colors">
              Retry
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="py-20 flex justify-center"><Loader2 className="w-8 h-8 text-cyan-400 animate-spin" /></div>
        ) : !fetchError && (
          <>
            {/* List View */}
            {viewMode === "list" && (
              <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-white/5 text-white/50 uppercase text-[10px] font-bold tracking-wider">
                      <tr>
                        <th className="px-6 py-4 w-12">
                          <input type="checkbox" checked={selectedIds.size === patients.length && patients.length > 0} onChange={toggleAll} className="rounded border-white/20 bg-black/50 text-cyan-500 focus:ring-cyan-500" />
                        </th>
                        <th className="px-6 py-4">Patient Name & ID</th>
                        <th className="px-6 py-4">Demographics</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4">Registered</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {patients.map(p => (
                        <tr key={p.id} className="hover:bg-white/5 transition-colors cursor-pointer" onClick={() => router.push(`/patients/${p.id}`)}>
                          <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                            <input type="checkbox" checked={selectedIds.has(p.id)} onChange={() => toggleSelection(p.id)} className="rounded border-white/20 bg-black/50 text-cyan-500 focus:ring-cyan-500" />
                          </td>
                          <td className="px-6 py-4">
                            <p className="font-bold text-white">{p.first_name} {p.last_name}</p>
                            <p className="text-xs text-cyan-400 font-mono mt-0.5">{p.patient_number}</p>
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-white/80">{p.date_of_birth}</p>
                            <p className="text-xs text-white/50 capitalize mt-0.5">{p.gender} {p.blood_group ? `• ${p.blood_group}` : ""}</p>
                          </td>
                          <td className="px-6 py-4">
                            <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase border ${STATUS_COLORS[p.status]}`}>
                              {p.status.replace("_", " ")}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-white/60">
                            {p.created_at ? new Date(p.created_at).toLocaleDateString() : "—"}
                          </td>
                          <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                            <button onClick={() => router.push(`/patients/${p.id}`)} className="text-cyan-400 hover:underline text-xs font-bold">View Profile</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {patients.length === 0 && <div className="p-8 text-center text-white/40">No patients found.</div>}
                </div>
              </div>
            )}

            {/* Kanban View */}
            {viewMode === "kanban" && (
              <div className="flex gap-4 overflow-x-auto pb-4 snap-x">
                {KANBAN_COLUMNS.map(col => {
                  const colPatients = patients.filter(p => p.status === col);
                  return (
                    <div key={col} className="min-w-[300px] w-[300px] flex-shrink-0 bg-white/5 border border-white/10 rounded-2xl flex flex-col snap-start">
                      <div className="p-4 border-b border-white/10 flex justify-between items-center">
                        <h3 className="font-bold text-sm uppercase tracking-wider text-white/80">{col.replace("_", " ")}</h3>
                        <span className="bg-white/10 text-white/60 text-xs px-2 py-0.5 rounded-full">{colPatients.length}</span>
                      </div>
                      <div className="p-3 space-y-3 overflow-y-auto max-h-[600px] custom-scrollbar">
                        {colPatients.map(p => (
                          <div key={p.id} onClick={() => router.push(`/patients/${p.id}`)} className="bg-black/50 border border-white/10 rounded-xl p-4 cursor-pointer hover:border-cyan-500/50 transition-colors">
                            <p className="font-bold text-sm text-white mb-1">{p.first_name} {p.last_name}</p>
                            <p className="text-[10px] text-cyan-400 font-mono mb-3">{p.patient_number}</p>
                            <div className="flex justify-between items-center text-xs text-white/50">
                              <span>{p.gender.charAt(0).toUpperCase()} • {p.date_of_birth}</span>
                            </div>
                          </div>
                        ))}
                        {colPatients.length === 0 && <div className="text-center p-4 text-white/30 text-xs italic border border-dashed border-white/10 rounded-xl">Empty</div>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Controls */}
            {viewMode === "list" && (
              <div className="flex justify-between items-center bg-white/5 border border-white/10 rounded-xl p-4">
                <div className="text-sm text-white/50">
                  Showing <span className="font-bold text-white">{(page - 1) * perPage + 1}</span> to <span className="font-bold text-white">{Math.min(page * perPage, totalCount)}</span> of <span className="font-bold text-white">{totalCount}</span> patients
                </div>
                <div className="flex items-center gap-4">
                  <select value={perPage} onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }} className="bg-black/50 border border-white/10 rounded-lg px-2 py-1.5 text-xs outline-none text-white/80">
                    <option value={10}>10 per page</option>
                    <option value={25}>25 per page</option>
                    <option value={50}>50 per page</option>
                    <option value={100}>100 per page</option>
                  </select>
                  <div className="flex gap-1">
                    <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="p-1.5 rounded-md bg-white/10 hover:bg-white/20 disabled:opacity-30 transition-colors"><ChevronLeft className="w-4 h-4" /></button>
                    <button onClick={() => setPage(p => p + 1)} disabled={page * perPage >= totalCount} className="p-1.5 rounded-md bg-white/10 hover:bg-white/20 disabled:opacity-30 transition-colors"><ChevronRight className="w-4 h-4" /></button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* --- MODALS (Retained from previous) --- */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsModalOpen(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-md bg-zinc-900 border border-white/10 p-6 rounded-2xl shadow-2xl z-10 max-h-[90vh] overflow-y-auto">
              <button onClick={() => setIsModalOpen(false)} className="absolute top-4 right-4 text-white/40 hover:text-white"><X className="w-5 h-5" /></button>
              <h2 className="text-xl font-bold font-syne mb-1 flex items-center gap-2"><Users className="text-cyan-400 w-5 h-5" /> Add New Patient</h2>
              <p className="text-white/50 text-sm mb-6">Enter patient details. Portal access is optional.</p>
              <form onSubmit={handleCreatePatient} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div><label className="block text-xs text-white/50 mb-1">First Name *</label><input type="text" required value={firstName} onChange={e => setFirstName(e.target.value)} className="w-full bg-black/50 border border-white/10 rounded-lg p-2 text-sm focus:border-cyan-500 outline-none" /></div>
                  <div><label className="block text-xs text-white/50 mb-1">Last Name *</label><input type="text" required value={lastName} onChange={e => setLastName(e.target.value)} className="w-full bg-black/50 border border-white/10 rounded-lg p-2 text-sm focus:border-cyan-500 outline-none" /></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div><label className="block text-xs text-white/50 mb-1">Date of Birth *</label><input type="date" required value={dob} onChange={e => setDob(e.target.value)} className="w-full bg-black/50 border border-white/10 rounded-lg p-2 text-sm focus:border-cyan-500 outline-none [color-scheme:dark]" /></div>
                  <div><label className="block text-xs text-white/50 mb-1">Gender *</label><select value={gender} onChange={e => setGender(e.target.value)} className="w-full bg-black/50 border border-white/10 rounded-lg p-2 text-sm focus:border-cyan-500 outline-none"><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select></div>
                </div>
                <div><label className="block text-xs text-white/50 mb-1">Medical History</label><textarea rows={3} value={medicalHistory} onChange={e => setMedicalHistory(e.target.value)} className="w-full bg-black/50 border border-white/10 rounded-lg p-2 text-sm focus:border-cyan-500 outline-none resize-none" placeholder="Known conditions, previous surgeries..." /></div>
                <div className="pt-4 border-t border-white/10"><h3 className="text-sm font-bold mb-3 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-blue-500"></span> Portal Access (Optional)</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div><label className="block text-xs text-white/50 mb-1">Email</label><input type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full bg-black/50 border border-white/10 rounded-lg p-2 text-sm focus:border-blue-500 outline-none" /></div>
                    <div><label className="block text-xs text-white/50 mb-1">Temporary Password</label><input type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-black/50 border border-white/10 rounded-lg p-2 text-sm focus:border-blue-500 outline-none" /></div>
                  </div>
                </div>
                <button type="submit" disabled={submitLoading} className="w-full bg-cyan-500 hover:bg-cyan-400 text-black font-bold py-3 rounded-lg mt-6 flex justify-center">{submitLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Save Patient Record"}</button>
              </form>
            </motion.div>
          </div>
        )}

        {isCsvModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !csvLoading && setIsCsvModalOpen(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative w-full max-w-md bg-zinc-900 border border-white/10 p-6 rounded-2xl shadow-2xl z-10">
              {!csvLoading && <button onClick={() => setIsCsvModalOpen(false)} className="absolute top-4 right-4 text-white/40 hover:text-white"><X className="w-5 h-5" /></button>}
              <h2 className="text-xl font-bold font-syne mb-2 flex items-center gap-2"><UploadCloud className="text-cyan-400 w-5 h-5" /> Import Patients via CSV</h2>
              <p className="text-white/50 text-sm mb-6">Upload a CSV file to bulk import patient records.</p>
              {!uploadResult ? (
                <div className="space-y-4">
                  <div 
                    onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}
                    className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-colors ${isDragOver ? "border-cyan-500 bg-cyan-500/10" : "border-white/20 bg-white/5 hover:border-white/40"}`}
                  >
                    <FileText className="w-10 h-10 mx-auto text-white/40 mb-3" />
                    {csvFile ? <p className="text-cyan-400 font-medium mb-1">{csvFile.name}</p> : <p className="text-white/80 font-medium mb-1">Drag & drop your CSV here</p>}
                    <p className="text-xs text-white/40">or click to browse</p>
                    <input type="file" ref={fileInputRef} onChange={(e) => { const f = e.target.files?.[0]; if (f) setCsvFile(f); }} accept=".csv" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
                  </div>
                  <button onClick={handleUploadCSV} disabled={!csvFile || csvLoading} className="w-full bg-cyan-500 hover:bg-cyan-400 disabled:bg-white/10 disabled:text-white/40 text-black font-bold py-3 rounded-lg flex justify-center transition-colors">
                    {csvLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Start Import"}
                  </button>
                </div>
              ) : (
                <div className="space-y-4 text-center">
                  <div className="flex justify-center gap-4 mb-6">
                    <div className="bg-green-500/10 border border-green-500/30 p-4 rounded-xl flex-1"><CheckCircle2 className="w-6 h-6 text-green-400 mx-auto mb-2" /><div className="text-2xl font-bold text-green-400">{uploadResult.success}</div><div className="text-xs text-green-400/70">Imported</div></div>
                    <div className="bg-red-500/10 border border-red-500/30 p-4 rounded-xl flex-1"><AlertCircle className="w-6 h-6 text-red-400 mx-auto mb-2" /><div className="text-2xl font-bold text-red-400">{uploadResult.error}</div><div className="text-xs text-red-400/70">Failed</div></div>
                  </div>
                  {uploadResult.errors.length > 0 && (
                    <div className="text-left bg-black/50 border border-white/10 rounded-xl p-3 max-h-40 overflow-y-auto">
                      <p className="text-xs font-bold text-red-400 mb-2 sticky top-0 bg-black/50 pb-1">Error Log:</p>
                      <ul className="space-y-1">{uploadResult.errors.map((err, i) => <li key={i} className="text-xs text-white/60">• {err}</li>)}</ul>
                    </div>
                  )}
                  <button onClick={() => setIsCsvModalOpen(false)} className="w-full bg-white/10 hover:bg-white/20 text-white font-bold py-3 rounded-lg">Close</button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AppLayout>
  );
}
