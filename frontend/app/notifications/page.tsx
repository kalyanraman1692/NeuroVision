"use client";
import AppLayout from "@/components/AppLayout";
import { Bell, Check, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";

export default function NotificationsPage() {
  const { t } = useTranslation();
  const notifs = [
    { id: 1, text: "Scan processed for John Doe", sub: "Glioma detected with 94% confidence", time: "2 mins ago", read: false, type: "info" },
    { id: 2, text: "Low confidence alert for Sarah Smith", sub: "Manual review recommended", time: "1 hour ago", read: false, type: "warning" },
    { id: 3, text: "New doctor joined your clinic", sub: "Dr. Emily Davis has registered", time: "2 days ago", read: true, type: "system" }
  ];

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto space-y-8">
        <header className="mb-6 flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold font-syne flex items-center gap-3">
              <Bell className="text-cyan-400" /> {t("Notifications")}
            </h1>
            <p className="text-white/60 mt-2">Your latest updates and alerts.</p>
          </div>
          <button className="text-sm text-cyan-400 hover:text-cyan-300">Mark all as read</button>
        </header>

        <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden divide-y divide-white/5">
           {notifs.map(n => (
              <div key={n.id} className={`p-6 flex items-start gap-4 transition-colors hover:bg-white/[0.02] ${!n.read ? 'bg-cyan-500/5' : ''}`}>
                 <div className={`w-2 h-2 mt-2 rounded-full shrink-0 ${!n.read ? 'bg-cyan-400 shadow-[0_0_8px_#22d3ee]' : 'bg-transparent'}`}></div>
                 <div className="flex-1">
                    <h4 className="font-bold text-white">{n.text}</h4>
                    <p className={`text-sm mt-1 ${n.type === 'warning' ? 'text-yellow-400' : 'text-white/60'}`}>{n.sub}</p>
                    <p className="text-xs text-white/40 mt-2">{n.time}</p>
                 </div>
                 <div className="flex gap-2">
                    {!n.read && <button className="p-2 text-white/40 hover:text-cyan-400 hover:bg-white/5 rounded-lg"><Check className="w-4 h-4"/></button>}
                    <button className="p-2 text-white/40 hover:text-red-400 hover:bg-white/5 rounded-lg"><Trash2 className="w-4 h-4"/></button>
                 </div>
              </div>
           ))}
        </div>
      </div>
    </AppLayout>
  );
}
