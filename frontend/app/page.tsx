"use client";

import { motion } from "framer-motion";
import { ArrowRight, Brain, Activity, FileText, Shield, Zap, BarChart3, CheckCircle, ChevronRight } from "lucide-react";
import Link from "next/link";

const STATS = [
  { value: "98.2%", label: "Model Accuracy" },
  { value: "< 2s", label: "Inference Time" },
  { value: "4 Types", label: "Tumor Classes" },
  { value: "HIPAA", label: "Compliant" },
];

const FEATURES = [
  {
    icon: Activity,
    title: "Real-Time Analysis",
    desc: "Instant tumor classification using state-of-the-art ResNet18 PyTorch models with sub-second inference.",
    color: "text-cyan-400",
    bg: "bg-cyan-500/10",
    border: "border-cyan-500/20",
  },
  {
    icon: Brain,
    title: "Grad-CAM Heatmaps",
    desc: "Visual explainability with gradient-weighted class activation maps highlighting the exact tumor region.",
    color: "text-blue-400",
    bg: "bg-blue-500/10",
    border: "border-blue-500/20",
  },
  {
    icon: FileText,
    title: "Instant PDF Reports",
    desc: "Automated clinical report generation with patient data, scan results, and confidence metrics.",
    color: "text-purple-400",
    bg: "bg-purple-500/10",
    border: "border-purple-500/20",
  },
  {
    icon: Shield,
    title: "Clinical Compliance",
    desc: "Full audit trails, role-based access control, and encrypted data storage for regulatory compliance.",
    color: "text-green-400",
    bg: "bg-green-500/10",
    border: "border-green-500/20",
  },
  {
    icon: Zap,
    title: "Multi-Language Support",
    desc: "Interface available in English, Hindi, Telugu, and Tamil for regional medical teams.",
    color: "text-yellow-400",
    bg: "bg-yellow-500/10",
    border: "border-yellow-500/20",
  },
  {
    icon: BarChart3,
    title: "Advanced Analytics",
    desc: "Clinic-wide performance dashboards with trend analysis, confidence tracking, and CSV exports.",
    color: "text-orange-400",
    bg: "bg-orange-500/10",
    border: "border-orange-500/20",
  },
];

const HOW_IT_WORKS = [
  { step: "01", title: "Upload MRI Scan", desc: "Drag & drop or select a patient's MRI image in JPEG or PNG format." },
  { step: "02", title: "AI Classification", desc: "Our ResNet18 model analyzes the scan and classifies the tumor type in milliseconds." },
  { step: "03", title: "Review Heatmap", desc: "Grad-CAM visualization overlays the tumor region directly onto the original scan." },
  { step: "04", title: "Generate Report", desc: "Download a complete PDF clinical report ready for records and consultations." },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-white flex flex-col relative overflow-hidden">
      {/* Background blobs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute top-[-5%] left-[-5%] w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-[140px]" />
        <div className="absolute top-[30%] right-[-10%] w-[400px] h-[400px] bg-cyan-400/8 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] left-[20%] w-[600px] h-[400px] bg-indigo-600/8 rounded-full blur-[150px]" />
        {/* Subtle grid overlay */}
        <div className="absolute inset-0 opacity-[0.015]" style={{backgroundImage: "linear-gradient(rgba(255,255,255,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.3) 1px, transparent 1px)", backgroundSize: "60px 60px"}} />
      </div>

      {/* Top Navigation */}
      <motion.nav
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative z-20 w-full border-b border-white/[0.06] bg-black/20 backdrop-blur-xl"
      >
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="p-2 bg-gradient-to-br from-cyan-500/20 to-blue-600/20 rounded-xl border border-cyan-500/20 group-hover:border-cyan-400/40 transition-colors">
              <Brain className="w-6 h-6 text-cyan-400" />
            </div>
            <div>
              <span className="font-bold font-syne text-lg text-white tracking-tight">NeuroVision</span>
            </div>
          </Link>

          <div className="hidden md:flex items-center gap-8 text-sm text-white/60">
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a>
            <a href="#compliance" className="hover:text-white transition-colors">Compliance</a>
          </div>

          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm text-white/70 hover:text-white transition-colors px-4 py-2 hidden md:block">
              Sign In
            </Link>
            <Link
              href="/login"
              className="group flex items-center gap-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-all border border-cyan-400/20 hover:shadow-lg hover:shadow-cyan-500/20"
            >
              Get Started
              <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      </motion.nav>

      {/* Hero Section */}
      <main className="relative z-10 flex flex-col items-center text-center px-4 max-w-6xl mx-auto w-full pt-24 pb-20">
        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="mb-8 inline-flex items-center gap-2 px-4 py-2 bg-cyan-500/10 border border-cyan-500/20 rounded-full text-xs font-semibold text-cyan-400 uppercase tracking-wider"
        >
          <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-pulse" />
          AI-Powered Medical Imaging Platform
        </motion.div>

        {/* Main Heading */}
        <motion.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1 }}
          className="text-5xl md:text-7xl lg:text-8xl font-black mb-6 font-syne leading-[1.05] tracking-tight"
        >
          Detect Brain Tumors
          <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-400">
            with AI Precision
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.25 }}
          className="text-lg md:text-xl text-white/50 mb-12 max-w-2xl leading-relaxed"
        >
          NeuroVision delivers real-time MRI scan analysis, Grad-CAM explainability heatmaps, 
          and instant clinical PDF reports — all in one HIPAA-compliant platform.
        </motion.p>

        {/* CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="flex flex-col sm:flex-row gap-4 mb-20"
        >
          <Link
            href="/login"
            className="group relative inline-flex items-center justify-center gap-2 px-8 py-4 font-bold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 rounded-2xl transition-all duration-300 shadow-lg shadow-cyan-500/20 hover:shadow-cyan-500/40 hover:-translate-y-0.5 border border-cyan-400/20"
          >
            Launch Platform
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </Link>
          <a
            href="#how-it-works"
            className="inline-flex items-center justify-center gap-2 px-8 py-4 font-semibold text-white/70 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-2xl transition-all duration-300"
          >
            See How It Works
          </a>
        </motion.div>

        {/* Stats Bar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.55 }}
          className="w-full max-w-3xl grid grid-cols-2 md:grid-cols-4 gap-px bg-white/10 rounded-2xl overflow-hidden border border-white/10 mb-28"
        >
          {STATS.map((stat, i) => (
            <div key={i} className="bg-black/60 backdrop-blur-sm p-5 text-center">
              <div className="text-2xl md:text-3xl font-black font-syne text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400">
                {stat.value}
              </div>
              <div className="text-xs text-white/40 mt-1 font-medium uppercase tracking-wider">{stat.label}</div>
            </div>
          ))}
        </motion.div>

        {/* Features Grid */}
        <div id="features" className="w-full mb-28">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.6 }}
            className="mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-black font-syne mb-4">
              Everything You Need for{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400">
                Clinical Excellence
              </span>
            </h2>
            <p className="text-white/50 max-w-xl mx-auto">
              A complete AI-powered toolkit designed for neurologists, radiologists, and medical teams.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((feature, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.65 + idx * 0.08 }}
                className={`p-6 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.07] hover:border-white/[0.12] transition-all duration-300 text-left group cursor-default`}
              >
                <div className={`w-11 h-11 ${feature.bg} ${feature.border} border rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300`}>
                  <feature.icon className={`w-5 h-5 ${feature.color}`} />
                </div>
                <h3 className="text-lg font-bold mb-2 font-syne">{feature.title}</h3>
                <p className="text-white/50 text-sm leading-relaxed">{feature.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* How It Works */}
        <div id="how-it-works" className="w-full mb-28">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-black font-syne mb-4">
              From Upload to{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400">
                Diagnosis in 4 Steps
              </span>
            </h2>
            <p className="text-white/50 max-w-xl mx-auto">
              Our streamlined workflow gets you results in seconds, not hours.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {HOW_IT_WORKS.map((step, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: idx * 0.1 }}
                className="relative p-6 rounded-2xl bg-white/[0.03] border border-white/[0.07] text-left"
              >
                <div className="text-5xl font-black font-syne text-white/[0.06] mb-4 leading-none">{step.step}</div>
                <h3 className="text-lg font-bold mb-2 font-syne text-white">{step.title}</h3>
                <p className="text-white/50 text-sm leading-relaxed">{step.desc}</p>
                {idx < HOW_IT_WORKS.length - 1 && (
                  <div className="hidden lg:block absolute top-1/2 -right-3 -translate-y-1/2 z-10">
                    <ChevronRight className="w-6 h-6 text-white/20" />
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </div>

        {/* CTA Banner */}
        <motion.div
          id="compliance"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="w-full rounded-3xl bg-gradient-to-br from-cyan-900/30 to-blue-900/30 border border-cyan-500/20 p-10 md:p-16 text-center relative overflow-hidden"
        >
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-80 h-40 bg-cyan-400/10 rounded-full blur-[80px]" />
          </div>
          <div className="relative z-10">
            <div className="flex justify-center mb-6">
              <div className="flex gap-3">
                {["HIPAA Compliant", "Role-Based Access", "Full Audit Logs"].map((tag, i) => (
                  <span key={i} className="hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-white/10 border border-white/10 rounded-full text-xs font-medium text-white/70">
                    <CheckCircle className="w-3 h-3 text-green-400" />
                    {tag}
                  </span>
                ))}
              </div>
            </div>
            <h2 className="text-3xl md:text-5xl font-black font-syne mb-4">
              Ready to Transform Your{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400">
                Clinical Workflow?
              </span>
            </h2>
            <p className="text-white/50 max-w-xl mx-auto mb-8">
              Join medical teams using NeuroVision to deliver faster, more accurate neurological assessments.
            </p>
            <Link
              href="/login"
              className="group inline-flex items-center gap-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold px-10 py-4 rounded-2xl transition-all duration-300 shadow-xl shadow-cyan-500/25 hover:shadow-cyan-500/40 hover:-translate-y-0.5 border border-cyan-400/20"
            >
              Get Started Free
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/[0.06] py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-white/30">
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-cyan-400/50" />
            <span className="font-syne font-bold text-white/50">NeuroVision</span>
            <span>v2.4.0</span>
          </div>
          <p className="text-center">
            ⚕️ For clinical decision support only. Not a substitute for professional medical diagnosis.
          </p>
          <div className="flex gap-6">
            <Link href="/login" className="hover:text-white/60 transition-colors">Sign In</Link>
            <Link href="/signup" className="hover:text-white/60 transition-colors">Sign Up</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
