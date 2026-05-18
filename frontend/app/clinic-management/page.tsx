"use client";
import AppLayout from "@/components/AppLayout";
import { Building2, UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";

export default function ClinicManagementPage() {
  const { t } = useTranslation();
  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="mb-6 flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold font-syne flex items-center gap-3">
              <Building2 className="text-cyan-400" /> {t("Clinic Staff")}
            </h1>
            <p className="text-white/60 mt-2">Manage doctors and staff access for City General Hospital.</p>
          </div>
          <button className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-black rounded-lg flex items-center gap-2 font-bold"><UserPlus className="w-4 h-4"/> Invite Staff</button>
        </header>

        <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-white/5 text-xs uppercase text-white/50 border-b border-white/10">
                <th className="p-4 font-medium">Name</th>
                <th className="p-4 font-medium">Role</th>
                <th className="p-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
                <tr className="hover:bg-white/[0.02]">
                  <td className="p-4 font-bold text-white">Dr. Sarah Chen</td>
                  <td className="p-4 text-cyan-400 text-sm">Lead Neurologist (Admin)</td>
                  <td className="p-4"><span className="bg-green-500/20 text-green-400 px-2 py-1 rounded text-xs font-bold">Active</span></td>
                </tr>
                <tr className="hover:bg-white/[0.02]">
                  <td className="p-4 font-bold text-white">Dr. Emily Davis</td>
                  <td className="p-4 text-white/60 text-sm">Radiologist</td>
                  <td className="p-4"><span className="bg-green-500/20 text-green-400 px-2 py-1 rounded text-xs font-bold">Active</span></td>
                </tr>
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
