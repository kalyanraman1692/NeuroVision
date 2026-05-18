"use client";
import AppLayout from "@/components/AppLayout";
import { ShieldAlert, Download } from "lucide-react";
import { useTranslation } from "react-i18next";

export default function AuditLogsPage() {
  const { t } = useTranslation();
  const logs = [
    { id: 1, action: "Viewed Patient Record", user: "Dr. Sarah Chen", target: "Patient #1024", time: "2023-10-25 14:30:22", ip: "192.168.1.105" },
    { id: 2, action: "Downloaded Report", user: "Dr. Emily Davis", target: "Report #551", time: "2023-10-25 12:15:00", ip: "10.0.0.44" },
    { id: 3, action: "Failed Login Attempt", user: "Unknown", target: "System", time: "2023-10-24 03:22:11", ip: "45.22.11.9" },
  ];

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="mb-6 flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold font-syne flex items-center gap-3">
              <ShieldAlert className="text-red-400" /> {t("Audit Logs")}
            </h1>
            <p className="text-white/60 mt-2">Immutable record of system access and actions for HIPAA compliance.</p>
          </div>
          <button className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg flex items-center gap-2 text-sm font-medium"><Download className="w-4 h-4"/> Export PDF</button>
        </header>

        <div className="bg-black border border-white/10 rounded-2xl overflow-hidden">
          <table className="w-full text-left font-mono text-sm">
            <thead>
              <tr className="bg-white/5 border-b border-white/10 text-white/50">
                <th className="p-4">Timestamp</th>
                <th className="p-4">User</th>
                <th className="p-4">Action</th>
                <th className="p-4">Target</th>
                <th className="p-4">IP Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
               {logs.map(log => (
                  <tr key={log.id} className="hover:bg-white/5">
                     <td className="p-4 text-white/60">{log.time}</td>
                     <td className="p-4 text-cyan-400">{log.user}</td>
                     <td className={`p-4 ${log.action.includes('Failed') ? 'text-red-400' : 'text-white'}`}>{log.action}</td>
                     <td className="p-4 text-white/80">{log.target}</td>
                     <td className="p-4 text-white/40">{log.ip}</td>
                  </tr>
               ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
