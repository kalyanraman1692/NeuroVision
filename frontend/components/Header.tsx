"use client";

import { Search, Bell, Command, Sun, Moon } from "lucide-react";
import { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import VoiceController from "./VoiceController";
import LanguageSwitcher from "./LanguageSwitcher";

export default function Header({ onOpenMobile }: { onOpenMobile: () => void }) {
  const [showNotifications, setShowNotifications] = useState(false);

  // Keyboard shortcut for search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        document.getElementById('global-search')?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <header className="h-16 border-b border-white/10 bg-black/60 backdrop-blur-xl sticky top-0 z-30 flex items-center justify-between px-4 md:px-8">
      {/* Mobile Title (visible only on mobile) */}
      <div className="md:hidden font-syne font-bold tracking-tight text-lg text-white">NeuroVision</div>

      {/* Global Search - Desktop */}
      <div className="flex-1 max-w-md hidden md:flex items-center group relative">
        <Search className="w-4 h-4 text-white/40 absolute left-3 group-focus-within:text-cyan-400 transition-colors" />
        <input 
          id="global-search"
          type="text" 
          placeholder="Search patients, scans, or reports..." 
          className="w-full bg-white/5 border border-white/10 rounded-lg py-2 pl-10 pr-12 text-sm text-white focus:outline-none focus:ring-1 focus:ring-cyan-500/50 focus:bg-white/10 transition-all placeholder:text-white/30"
        />
        <div className="absolute right-3 flex items-center pointer-events-none">
          <kbd className="bg-white/10 border border-white/20 rounded px-1.5 py-0.5 text-[10px] font-mono text-white/50 flex items-center gap-0.5"><Command className="w-3 h-3"/>K</kbd>
        </div>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-4 ml-auto">
        {/* Dark/Light mode toggle placeholder */}
        <button aria-label="Toggle theme" className="text-white/40 hover:text-white transition-colors hidden md:block focus-visible:ring-2 focus-visible:ring-cyan-500 rounded">
          <Sun className="w-5 h-5" aria-hidden="true" />
        </button>
        
        <LanguageSwitcher />
        <VoiceController />

        {/* Notifications */}
        <div className="relative">
          <button 
            aria-label="View notifications"
            onClick={() => setShowNotifications(!showNotifications)}
            className="text-white/60 hover:text-white transition-colors relative p-1 focus-visible:ring-2 focus-visible:ring-cyan-500 rounded"
          >
            <Bell className="w-5 h-5" aria-hidden="true" />
            <span className="absolute top-0.5 right-1 w-2 h-2 bg-red-500 rounded-full border border-black ring-2 ring-red-500/20 animate-pulse"></span>
          </button>

          <AnimatePresence>
            {showNotifications && (
              <>
                <motion.div 
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="fixed inset-0 z-40" onClick={() => setShowNotifications(false)}
                />
                <motion.div 
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 top-full mt-2 w-80 bg-zinc-900 border border-white/10 shadow-2xl shadow-black rounded-xl overflow-hidden z-50"
                >
                  <div className="p-4 border-b border-white/10 flex items-center justify-between bg-white/5">
                    <h3 className="font-bold text-sm">Notifications</h3>
                    <button className="text-xs text-cyan-400 hover:text-cyan-300">Mark all read</button>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {/* Mock Notifications */}
                    <div className="p-4 border-b border-white/5 hover:bg-white/5 transition-colors cursor-pointer relative">
                      <div className="absolute left-2 top-4 w-1.5 h-1.5 bg-blue-500 rounded-full"></div>
                      <p className="text-sm text-white/90 pl-3">Scan processed for <span className="font-semibold text-white">John Doe</span></p>
                      <p className="text-xs text-cyan-400 mt-1 pl-3">Glioma detected (94% confidence)</p>
                      <p className="text-[10px] text-white/40 mt-2 pl-3">2 minutes ago</p>
                    </div>
                    <div className="p-4 border-b border-white/5 hover:bg-white/5 transition-colors cursor-pointer relative">
                      <div className="absolute left-2 top-4 w-1.5 h-1.5 bg-yellow-500 rounded-full"></div>
                      <p className="text-sm text-white/90 pl-3">Low confidence alert for <span className="font-semibold text-white">Sarah Smith</span></p>
                      <p className="text-xs text-yellow-400 mt-1 pl-3">Manual review recommended</p>
                      <p className="text-[10px] text-white/40 mt-2 pl-3">1 hour ago</p>
                    </div>
                  </div>
                  <div className="p-3 bg-black/50 text-center border-t border-white/10 hover:bg-white/5 transition-colors">
                    <Link href="/notifications" className="text-xs font-medium text-white/70 hover:text-white" onClick={() => setShowNotifications(false)}>
                      View all notifications
                    </Link>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
