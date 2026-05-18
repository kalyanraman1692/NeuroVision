"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { LayoutDashboard, PlusCircle, Users, Menu } from "lucide-react";
import Link from "next/link";
import "@/lib/i18n";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  // Initialize directly from window width to avoid layout flash on mount
  const [isCollapsed, setIsCollapsed] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 1024 : false
  );
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    // Auth guard: redirect to login if no token present
    const token = localStorage.getItem("access_token");
    if (!token) {
      router.replace("/login");
    } else {
      setAuthChecked(true);
    }
  }, [router]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const handleResize = () => {
      // Debounce resize to avoid thrashing state on every px change
      clearTimeout(timer);
      timer = setTimeout(() => {
        setIsCollapsed(window.innerWidth < 1024);
      }, 100);
    };
    window.addEventListener("resize", handleResize);
    return () => { window.removeEventListener("resize", handleResize); clearTimeout(timer); };
  }, []);

  // Don't render children until auth check is complete
  if (!authChecked) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex overflow-hidden">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:p-4 focus:bg-cyan-600 focus:text-white">Skip to content</a>
      {/* Sidebar - Desktop */}
      <div className="hidden md:block z-50">
        <Sidebar isCollapsed={isCollapsed} setIsCollapsed={setIsCollapsed} />
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {isMobileOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/80 backdrop-blur-sm z-40 md:hidden"
              onClick={() => setIsMobileOpen(false)}
            />
            <motion.div 
              initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }}
              transition={{ type: "spring", bounce: 0, duration: 0.4 }}
              className="fixed left-0 top-0 bottom-0 z-50 md:hidden w-72 bg-zinc-950 border-r border-white/10"
            >
              <Sidebar isCollapsed={false} setIsCollapsed={() => {}} isMobile onClose={() => setIsMobileOpen(false)} />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <div className="flex-1 flex flex-col transition-all duration-300 ease-in-out relative min-w-0">
        <Header onOpenMobile={() => setIsMobileOpen(true)} />
        
        <main id="main-content" className="flex-1 overflow-y-auto p-4 md:p-8 pb-24 md:pb-8 relative">
          {/* Breadcrumbs */}
          <div className="max-w-7xl mx-auto mb-4 hidden md:flex items-center text-xs text-white/40 font-medium capitalize">
             {pathname === '/dashboard' || pathname === '/' ? null : (
                <>
                   <Link href="/dashboard" className="hover:text-cyan-400 transition-colors">Dashboard</Link>
                   {pathname.split('/').filter(Boolean).map((part, i, arr) => (
                      <span key={part} className="flex items-center">
                         <span className="mx-2">/</span>
                         {i === arr.length - 1 ? <span className="text-white/80">{part.replace(/-/g, ' ')}</span> : <Link href={`/${arr.slice(0, i+1).join('/')}`} className="hover:text-cyan-400 transition-colors">{part.replace(/-/g, ' ')}</Link>}
                      </span>
                   ))}
                </>
             )}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="max-w-7xl mx-auto h-full"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>

        <footer className="py-6 border-t border-white/10 text-center text-xs text-white/40 hidden md:block mt-auto">
          <p>NeuroVision Decision Support Tool v2.4.0 • Not a diagnostic authority.</p>
          <p className="mt-1"><Link href="/model-info" className="hover:text-cyan-400 transition-colors">View AI Model Compliance Details</Link></p>
        </footer>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-zinc-950/90 backdrop-blur-lg border-t border-white/10 flex items-center justify-around z-40 px-2 pb-safe">
        <Link href="/dashboard" className="flex flex-col items-center justify-center w-full h-full gap-1">
          <LayoutDashboard className={`w-5 h-5 ${pathname === '/dashboard' ? 'text-cyan-400' : 'text-white/50'}`} />
          <span className={`text-[10px] ${pathname === '/dashboard' ? 'text-cyan-400 font-medium' : 'text-white/50'}`}>Dashboard</span>
        </Link>
        <Link href="/dashboard" className="flex flex-col items-center justify-center w-full h-full gap-1">
          <div className="bg-gradient-to-r from-cyan-500 to-blue-500 text-white p-3 rounded-full -mt-6 shadow-lg shadow-cyan-500/20 border-4 border-black">
            <PlusCircle className="w-6 h-6" />
          </div>
          <span className="text-[10px] text-white/50 font-medium mt-1">Scan</span>
        </Link>
        <Link href="/patients" className="flex flex-col items-center justify-center w-full h-full gap-1">
          <Users className={`w-5 h-5 ${pathname === '/patients' ? 'text-cyan-400' : 'text-white/50'}`} />
          <span className={`text-[10px] ${pathname === '/patients' ? 'text-cyan-400 font-medium' : 'text-white/50'}`}>Patients</span>
        </Link>
        <button onClick={() => setIsMobileOpen(true)} className="flex flex-col items-center justify-center w-full h-full gap-1 text-white/50">
          <Menu className="w-5 h-5" />
          <span className="text-[10px]">Menu</span>
        </button>
      </div>
    </div>
  );
}
