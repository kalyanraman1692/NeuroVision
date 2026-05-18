"use client";

import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { api } from "@/lib/api";
import {
  Brain, ShieldCheck, Cpu, BarChart3, Layers, Database,
  Target, Zap, Loader2
} from "lucide-react";

interface ModelInfo {
  architecture: string;
  variant: string;
  model_file: string;
  model_version: string;
  classes: string[];
  input_size: string;
  normalization: string;
  inference: string;
  explainability: string;
  test_accuracy: number;
  per_class_accuracy: Record<string, number>;
  test_images: number;
  train_samples: number;
  validation_samples: number;
  test_samples: number;
  dataset: string;
  confidence_threshold: number;
}

const CLASS_LABELS: Record<string, string> = {
  glioma_tumor: "Glioma Tumor",
  meningioma_tumor: "Meningioma Tumor",
  no_tumor: "No Tumor",
  pituitary_tumor: "Pituitary Tumor",
};

const CLASS_COLORS: Record<string, string> = {
  glioma_tumor: "bg-red-500",
  meningioma_tumor: "bg-orange-500",
  no_tumor: "bg-green-500",
  pituitary_tumor: "bg-blue-500",
};

export default function ModelInfoPage() {
  const [info, setInfo] = useState<ModelInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get<ModelInfo>("/model-info")
      .then(res => setInfo(res.data))
      .catch(() => setError("Failed to load model info from server."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="mb-6">
          <h1 className="text-3xl font-bold font-syne flex items-center gap-3">
            <Brain className="text-cyan-400" /> AI Model Information
          </h1>
          <p className="text-white/60 mt-2">Live transparency report for the active neural network.</p>
        </header>

        {loading && (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
          </div>
        )}

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-6 text-red-400 text-center">
            {error}
          </div>
        )}

        {info && (
          <>
            {/* Top Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { icon: Cpu, label: "Architecture", value: info.architecture, color: "text-cyan-400" },
                { icon: Target, label: "Overall Accuracy", value: `${info.test_accuracy}%`, color: "text-green-400" },
                { icon: Database, label: "Test Images", value: (info.test_images ?? 2388).toLocaleString(), color: "text-purple-400" },
                { icon: Zap, label: "Confidence Threshold", value: `${(info.confidence_threshold * 100).toFixed(0)}%`, color: "text-yellow-400" },
              ].map(({ icon: Icon, label, value, color }) => (
                <div key={label} className="bg-white/5 border border-white/10 rounded-2xl p-5">
                  <div className="flex items-center gap-2 mb-2">
                    <Icon className={`w-4 h-4 ${color}`} />
                    <span className="text-xs font-bold text-white/40 uppercase tracking-widest">{label}</span>
                  </div>
                  <p className={`text-2xl font-bold ${color}`}>{value}</p>
                </div>
              ))}
            </div>

            {/* Per-Class Accuracy */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
              <h3 className="flex items-center gap-2 text-sm font-bold text-white/40 uppercase tracking-widest mb-5">
                <BarChart3 className="w-4 h-4" /> Per-Class Accuracy
              </h3>
              <div className="space-y-4">
                {Object.entries(info.per_class_accuracy).map(([cls, acc]) => (
                  <div key={cls}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-white/80 font-medium">{CLASS_LABELS[cls] ?? cls}</span>
                      <span className="font-bold text-white">{acc.toFixed(2)}%</span>
                    </div>
                    <div className="w-full bg-white/10 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${CLASS_COLORS[cls] ?? "bg-cyan-500"} transition-all duration-700`}
                        style={{ width: `${acc}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Architecture Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-white/40 uppercase tracking-widest">
                  <Layers className="w-4 h-4" /> Architecture Details
                </h3>
                {[
                  ["Base Model", info.architecture],
                  ["FC Head", info.variant],
                  ["Input Size", info.input_size],
                  ["Normalization", info.normalization],
                  ["Inference Method", info.inference],
                  ["Explainability", info.explainability],
                  ["Model File", info.model_file],
                  ["Version", info.model_version],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between text-sm border-b border-white/5 pb-2 last:border-0 last:pb-0">
                    <span className="text-white/50">{k}</span>
                    <span className="text-white font-medium text-right max-w-[55%] break-words">{v}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-4">
                {/* Output Classes */}
                <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-white/40 uppercase tracking-widest mb-4">
                    <Target className="w-4 h-4" /> Output Classes
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {info.classes.map(c => (
                      <span key={c} className="px-3 py-1 bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 rounded-full text-xs font-bold">
                        {c.replace("_", " ")}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Dataset */}
                <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-4">
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-bold text-white/40 uppercase tracking-widest mb-3">
                      <Database className="w-4 h-4" /> Training Dataset
                    </h3>
                    <p className="text-white font-medium">{info.dataset}</p>
                  </div>
                  <div className="space-y-2 border-t border-white/5 pt-4 text-sm">
                    <div className="flex justify-between">
                      <span className="text-white/50">Train Samples</span>
                      <span className="text-white font-bold text-cyan-400">{(info.train_samples ?? 24696).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/50">Validation Samples</span>
                      <span className="text-white font-bold text-green-400">{(info.validation_samples ?? 4357).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/50">Test Samples</span>
                      <span className="text-white font-bold text-purple-400">{(info.test_samples ?? 2388).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Compliance Note */}
            <div className="bg-green-500/10 border border-green-500/20 rounded-2xl p-6 flex items-start gap-4">
              <ShieldCheck className="w-8 h-8 text-green-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-green-400 text-lg mb-2">FDA & CE Compliance Note</h3>
                <p className="text-sm text-green-400/80 leading-relaxed">
                  This software acts as a Computer-Aided Detection (CADe) tool. It is strictly a decision support system
                  designed to assist certified radiologists. It does not replace professional medical judgment.
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
