"use client";

import { useTranslation } from "react-i18next";
import { Globe } from "lucide-react";
import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import "@/lib/i18n";

const LANGUAGES = [
  { code: "en", name: "English" },
  { code: "hi", name: "हिन्दी" },
  { code: "te", name: "తెలుగు" },
  { code: "ta", name: "தமிழ்" },
];

export default function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  // Track selected language in local state so the button re-renders immediately
  const [currentLang, setCurrentLang] = useState(
    () => (typeof window !== "undefined" ? localStorage.getItem("lng") || "en" : "en")
  );

  const changeLanguage = useCallback(
    (lng: string) => {
      i18n.changeLanguage(lng);
      localStorage.setItem("lng", lng);
      setCurrentLang(lng);
      setIsOpen(false);
    },
    [i18n]
  );

  return (
    <div className="relative">
      <button
        aria-label="Change language"
        onClick={() => setIsOpen(!isOpen)}
        className="text-white/60 hover:text-white transition-colors p-2 rounded-lg focus-visible:ring-2 focus-visible:ring-cyan-500 flex items-center gap-2"
      >
        <Globe className="w-5 h-5" aria-hidden="true" />
        <span className="text-xs font-bold uppercase hidden md:inline-block">{currentLang}</span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-40" onClick={() => setIsOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 top-full mt-2 w-36 bg-zinc-900 border border-white/10 shadow-2xl shadow-black rounded-xl overflow-hidden z-50"
            >
              {LANGUAGES.map((lng) => (
                <button
                  key={lng.code}
                  onClick={() => changeLanguage(lng.code)}
                  className={`w-full text-left px-4 py-2.5 text-sm hover:bg-white/5 transition-colors flex items-center gap-2 ${
                    currentLang === lng.code ? "text-cyan-400 font-bold" : "text-white/80"
                  }`}
                >
                  {currentLang === lng.code && (
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
                  )}
                  {lng.name}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
