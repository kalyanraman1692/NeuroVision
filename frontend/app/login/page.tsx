"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { BrainCircuit, Lock, Mail, Loader2, ArrowRight, UserCircle, Stethoscope, CheckCircle, Activity, FileText } from "lucide-react";
import Link from "next/link";
import { api, getApiErrorDetail } from "@/lib/api";

const PERKS = [
  { icon: Activity, text: "Real-time AI tumor classification" },
  { icon: BrainCircuit, text: "Grad-CAM explainability heatmaps" },
  { icon: FileText, text: "Instant clinical PDF reports" },
  { icon: CheckCircle, text: "HIPAA-compliant & fully audited" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loginType, setLoginType] = useState<"doctor" | "patient">("doctor");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await api.post("/auth/login", {
        username: email,
        password: password
      });
      localStorage.setItem("access_token", res.data.access_token);
      
      // Fetch user profile to redirect correctly
      const meRes = await api.get("/auth/me", {
        headers: { Authorization: `Bearer ${res.data.access_token}` }
      });
      
      if (meRes.data.role === "patient") {
        router.push("/patient-dashboard");
      } else {
        router.push("/dashboard");
      }
    } catch (err: unknown) {
      setError(getApiErrorDetail(err, "Failed to login"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050A14] flex relative overflow-hidden">
      {/* Ambient blobs */}
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute top-[-10%] left-[-5%] w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-[140px]" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[400px] h-[400px] bg-cyan-400/8 rounded-full blur-[120px]" />
      </div>

      {/* Left decorative panel — desktop only */}
      <div className="hidden lg:flex lg:w-1/2 relative flex-col justify-between p-12 border-r border-white/[0.06] overflow-hidden">
        {/* Grid background */}
        <div className="absolute inset-0 opacity-[0.03]" style={{backgroundImage: "linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)", backgroundSize: "48px 48px"}} />
        
        {/* Logo */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="p-2.5 bg-gradient-to-br from-cyan-500/20 to-blue-600/20 rounded-xl border border-cyan-500/20">
            <BrainCircuit className="w-7 h-7 text-cyan-400" />
          </div>
          <div>
            <span className="font-bold font-syne text-xl text-white tracking-tight">NeuroVision</span>
          </div>
        </div>

        {/* Central content */}
        <div className="relative z-10">
          {/* Large decorative brain icon */}
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            className="mb-10"
          >
            <div className="w-32 h-32 bg-gradient-to-br from-cyan-500/20 to-blue-600/20 rounded-3xl border border-cyan-500/20 flex items-center justify-center mb-8 shadow-xl shadow-cyan-500/10">
              <BrainCircuit className="w-16 h-16 text-cyan-400" />
            </div>
          </motion.div>

          <h2 className="text-4xl font-black font-syne text-white mb-4 leading-tight">
            The Future of<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400">
              Neurological AI
            </span>
          </h2>
          <p className="text-white/50 text-lg mb-10 leading-relaxed max-w-sm">
            Clinically-grade brain tumor detection powered by deep learning — built for medical professionals.
          </p>

          <div className="space-y-4">
            {PERKS.map((perk, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + i * 0.1 }}
                className="flex items-center gap-3 text-white/70"
              >
                <div className="w-8 h-8 bg-cyan-500/10 border border-cyan-500/20 rounded-lg flex items-center justify-center shrink-0">
                  <perk.icon className="w-4 h-4 text-cyan-400" />
                </div>
                <span className="text-sm">{perk.text}</span>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Bottom disclaimer */}
        <div className="relative z-10 text-xs text-white/25 max-w-xs">
          ⚕️ For clinical decision support only. Not a substitute for professional medical diagnosis.
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center p-6 relative z-10">
        <motion.div 
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="w-full max-w-md"
        >
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center justify-center gap-3 mb-8">
            <div className="p-2 bg-gradient-to-br from-cyan-500/20 to-blue-600/20 rounded-xl border border-cyan-500/20">
              <BrainCircuit className="w-6 h-6 text-cyan-400" />
            </div>
            <span className="font-bold font-syne text-xl text-white">NeuroVision</span>
          </div>

          {/* Form header */}
          <div className="mb-8">
            <h1 className="text-3xl font-black font-syne text-white mb-2">Welcome back</h1>
            <p className="text-white/50">Sign in to your NeuroVision account</p>
          </div>

          {/* Login type toggle */}
          <div className="flex bg-white/[0.04] p-1 rounded-xl border border-white/[0.08] mb-8">
            <button 
              onClick={() => setLoginType("doctor")}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all flex items-center justify-center gap-2 ${
                loginType === "doctor" 
                  ? "bg-gradient-to-r from-cyan-600/80 to-blue-600/80 text-white border border-cyan-400/20 shadow-lg shadow-cyan-500/10" 
                  : "text-white/40 hover:text-white/70"
              }`}
            >
              <Stethoscope className="w-4 h-4" /> Doctor / Clinician
            </button>
            <button 
              onClick={() => setLoginType("patient")}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all flex items-center justify-center gap-2 ${
                loginType === "patient" 
                  ? "bg-gradient-to-r from-cyan-600/80 to-blue-600/80 text-white border border-cyan-400/20 shadow-lg shadow-cyan-500/10" 
                  : "text-white/40 hover:text-white/70"
              }`}
            >
              <UserCircle className="w-4 h-4" /> Patient
            </button>
          </div>

          {error && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm flex items-center gap-2"
            >
              <div className="w-1.5 h-1.5 bg-red-400 rounded-full shrink-0" />
              {error}
            </motion.div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-white/50 uppercase tracking-wider">Email Address</label>
              <div className="relative group">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 group-focus-within:text-cyan-400 transition-colors" />
                <input 
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  suppressHydrationWarning
                  className="w-full bg-white/[0.04] border border-white/[0.08] focus:border-cyan-500/50 rounded-xl py-3 pl-11 pr-4 text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/10 transition-all placeholder:text-white/25"
                  placeholder={loginType === "doctor" ? "doctor@hospital.com" : "patient@email.com"}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-white/50 uppercase tracking-wider">Password</label>
                <a href="#" className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors">Forgot password?</a>
              </div>
              <div className="relative group">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 group-focus-within:text-cyan-400 transition-colors" />
                <input 
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  suppressHydrationWarning
                  className="w-full bg-white/[0.04] border border-white/[0.08] focus:border-cyan-500/50 rounded-xl py-3 pl-11 pr-12 text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/10 transition-all placeholder:text-white/25"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:from-white/10 disabled:to-white/10 disabled:text-white/30 text-white rounded-xl py-3.5 font-bold text-sm transition-all flex items-center justify-center gap-2 group mt-2 shadow-lg shadow-cyan-500/10 hover:shadow-cyan-500/20 border border-cyan-400/10"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  Sign In to NeuroVision
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

          <p className="text-center text-white/40 text-sm mt-8">
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="text-cyan-400 hover:text-cyan-300 font-semibold transition-colors">
              Create account
            </Link>
          </p>

          <p className="text-center text-white/20 text-xs mt-6">
            By signing in you agree to our Terms of Service and Privacy Policy.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
