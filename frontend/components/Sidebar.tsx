"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { 
  LayoutDashboard, Users, Clock, LogOut, BrainCircuit, PlusCircle, 
  BarChart3, FileText, Bell, Settings, ShieldAlert, ChevronsLeft, ChevronsRight, 
  Activity, X, Building2 
} from "lucide-react";

export default function Sidebar({ 
  isCollapsed, 
  setIsCollapsed, 
  isMobile, 
  onClose 
}: { 
  isCollapsed: boolean, 
  setIsCollapsed: (c: boolean) => void,
  isMobile?: boolean,
  onClose?: () => void
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useTranslation();
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);

  useEffect(() => {
    api.get("/auth/me")
      .then(res => {
        setUser(res.data);
      })
      .catch(() => {});
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    router.push("/login");
  };

  const navGroups = [
    {
      label: "MAIN",
      items: [
        { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      ]
    },
    {
      label: "CLINICAL",
      items: [
        { name: "Scan Queue", href: "/scan-queue", icon: Activity },
        { name: "Compare", href: "/compare", icon: BrainCircuit },
        { name: "Analytics", href: "/analytics", icon: BarChart3 },
        { name: "Reports", href: "/reports", icon: FileText },
      ]
    },
    {
      label: "MANAGEMENT",
      items: [
        { name: "Patients", href: "/patients", icon: Users },
        { name: "History", href: "/history", icon: Clock },
        { name: "Clinic Staff", href: "/clinic-management", icon: Building2 },
      ]
    },
    {
      label: "SYSTEM",
      items: [
        { name: "Notifications", href: "/notifications", icon: Bell },
        { name: "Audit Logs", href: "/audit-logs", icon: ShieldAlert },
        { name: "Settings", href: "/settings", icon: Settings },
      ]
    }
  ];

  return (
    <motion.aside 
      initial={false}
      animate={{ width: isCollapsed && !isMobile ? 80 : 288 }}
      className="bg-zinc-950/80 backdrop-blur-xl border-r border-white/10 h-screen flex flex-col relative z-50"
    >
      {/* Desktop Collapse Toggle */}
      {!isMobile && (
        <button 
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="absolute -right-3 top-20 w-6 h-6 bg-zinc-800 border border-white/10 rounded-full flex items-center justify-center text-white/50 hover:text-white hover:bg-zinc-700 z-50 shadow-lg focus-visible:ring-2 focus-visible:ring-cyan-500"
        >
          {isCollapsed ? <ChevronsRight className="w-4 h-4" aria-hidden="true" /> : <ChevronsLeft className="w-4 h-4" aria-hidden="true" />}
        </button>
      )}

      {/* Clinic Logo & Quick Stats */}
      <div className="p-4 md:p-6 border-b border-white/10 shrink-0">
        <div className="flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-cyan-500/20 to-blue-500/20 rounded-xl border border-cyan-500/20">
              <BrainCircuit className="w-6 h-6 text-cyan-400" />
            </div>
            {(!isCollapsed || isMobile) && (
              <div className="flex flex-col overflow-hidden">
                <span className="font-bold font-syne text-xl tracking-tight text-white leading-tight">NeuroVision</span>
                <span className="text-[10px] text-white/40 font-medium uppercase tracking-widest truncate">City General Hosp.</span>
              </div>
            )}
          </Link>
          {isMobile && (
            <button aria-label="Close sidebar" onClick={onClose} className="p-2 text-white/50 hover:text-white bg-white/5 rounded-lg focus-visible:ring-2 focus-visible:ring-cyan-500">
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {(!isCollapsed || isMobile) && (
          <div className="mt-6 flex items-center justify-between gap-1 p-2 bg-white/5 border border-white/10 rounded-xl">
            <div className="flex flex-col items-center flex-1 border-r border-white/10">
              <span className="text-[9px] text-white/40 uppercase font-medium">Scans</span>
              <span className="text-sm font-bold text-white mt-0.5">14</span>
            </div>
            <div className="flex flex-col items-center flex-1 border-r border-white/10">
              <span className="text-[9px] text-white/40 uppercase font-medium">Month</span>
              <span className="text-sm font-bold text-white mt-0.5">342</span>
            </div>
            <div className="flex flex-col items-center flex-1">
              <span className="text-[9px] text-white/40 uppercase font-medium">Avg Conf</span>
              <span className="text-sm font-bold text-cyan-400 mt-0.5">92%</span>
            </div>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-none py-6 px-3 flex flex-col gap-6">
        
        {/* Primary Action */}
        <div className={isCollapsed && !isMobile ? "flex justify-center" : ""}>
          <Link href="/dashboard?new=true" className={`flex items-center justify-center gap-2 rounded-xl transition-all font-medium text-white shadow-lg shadow-cyan-500/20 hover:shadow-cyan-500/40 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 border border-cyan-400/30 ${isCollapsed && !isMobile ? "p-3 rounded-2xl" : "px-4 py-3"}`}>
            <PlusCircle className="w-5 h-5 shrink-0" />
            {(!isCollapsed || isMobile) && <span className="truncate">{t("New Scan")}</span>}
          </Link>
        </div>

        {/* Nav Groups */}
        {navGroups.map((group, i) => (
          <div key={i} className="flex flex-col gap-1">
            {(!isCollapsed || isMobile) && (
              <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest px-3 mb-2">
                {group.label}
              </span>
            )}
            {group.items.map(item => {
              const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href + '/'));
              return (
                <Link 
                  key={item.href}
                  href={item.href}
                  title={isCollapsed && !isMobile ? item.name : undefined}
                  className="group relative flex items-center"
                  onClick={() => { if(isMobile && onClose) onClose(); }}
                >
                  {/* Active Indicator Border */}
                  {isActive && (
                    <motion.div 
                      layoutId="activeNavIndicator"
                      className="absolute left-0 top-1 bottom-1 w-1 bg-cyan-400 rounded-r-full shadow-[0_0_10px_rgba(34,211,238,0.5)] z-10"
                    />
                  )}
                  
                  <div className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 ml-1 ${
                    isActive 
                      ? "bg-cyan-500/10 text-white font-medium" 
                      : "text-white/50 hover:text-white hover:bg-white/5 hover:translate-x-1"
                  } ${isCollapsed && !isMobile ? "justify-center px-0 py-3 ml-0" : ""}`}>
                    <item.icon className={`${isCollapsed && !isMobile ? "w-6 h-6" : "w-5 h-5"} shrink-0 ${isActive ? "text-cyan-400" : "text-white/40 group-hover:text-white/80 transition-colors"}`} />
                    {(!isCollapsed || isMobile) && <span className="truncate">{t(item.name)}</span>}
                  </div>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="mt-auto border-t border-white/10 bg-black/20 p-4 shrink-0">
        {/* Help Link */}
        <Link href="/model-info" className={`flex items-center gap-3 px-3 py-2 mb-4 rounded-lg text-white/50 hover:text-white hover:bg-white/5 transition-colors ${isCollapsed && !isMobile ? "justify-center" : ""}`}>
          <div className="w-5 h-5 rounded-full border border-current flex items-center justify-center text-xs font-bold shrink-0">?</div>
          {(!isCollapsed || isMobile) && <span className="truncate">Help & Docs</span>}
        </Link>

        {/* User Profile */}
        <div className={`flex items-center ${isCollapsed && !isMobile ? "justify-center" : "justify-between"}`}>
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="relative shrink-0">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-600/20 to-blue-600/20 border border-cyan-500/30 flex items-center justify-center font-bold font-syne text-cyan-400">
                {user?.name ? user.name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase() : "DR"}
              </div>
              <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-zinc-950 rounded-full"></div>
            </div>
            {(!isCollapsed || isMobile) && (
              <div className="flex flex-col overflow-hidden">
                <span className="text-sm font-bold text-white truncate">{user?.name ? `Dr. ${user.name}` : "Loading..."}</span>
                <span className="text-[10px] text-white/40 uppercase tracking-wider truncate">{user?.role === "doctor" ? "Lead Neurologist" : (user?.role || "Staff")}</span>
              </div>
            )}
          </div>
          {(!isCollapsed || isMobile) && (
            <button aria-label="Log out" onClick={handleLogout} className="p-2 text-white/40 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors shrink-0 focus-visible:ring-2 focus-visible:ring-red-500">
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </motion.aside>
  );
}
