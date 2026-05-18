"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { 
  Activity, ArrowUpRight, ArrowRight, ArrowDownRight, 
  FileImage, Brain, FileText, Loader2, Calendar 
} from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

interface Analytics {
  total_scans: number;
  first_scan_date: string;
  last_scan_date: string;
  most_frequent_prediction: string;
  avg_confidence: number;
  reports_generated: number;
  risk_trend: "improving" | "stable" | "worsening";
  progression: Array<{date: string, confidence: number, prediction: string}>;
}

export default function AnalyticsTab({ patientId }: { patientId: string }) {
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchAnalytics() {
      try {
        const res = await api.get(`/patients/${patientId}/analytics`);
        setData(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchAnalytics();
  }, [patientId]);

  if (loading) return <div className="p-12 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-cyan-400" /></div>;
  if (!data || data.total_scans === 0) return (
    <div className="p-12 text-center text-white/40 bg-white/5 border border-white/10 rounded-2xl">
      <Activity className="w-12 h-12 mx-auto mb-4 opacity-20" />
      <p>Not enough data to generate patient analytics.</p>
      <p className="text-sm mt-1 text-white/30">Upload MRI scans to unlock predictive analytics.</p>
    </div>
  );

  const TREND_CONFIG = {
    improving: { icon: ArrowDownRight, color: "text-green-400", bg: "bg-green-500/10", border: "border-green-500/30", text: "Condition Improving" },
    stable: { icon: ArrowRight, color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/30", text: "Condition Stable" },
    worsening: { icon: ArrowUpRight, color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/30", text: "Condition Worsening" },
  };

  const trend = TREND_CONFIG[data.risk_trend];
  const TrendIcon = trend.icon;

  const chartData = data.progression.map(p => ({
    date: new Date(p.date).toLocaleDateString(),
    confidence: p.prediction !== "no_tumor" ? p.confidence : 0,
  }));

  return (
    <div className="space-y-6">
      
      {/* Top Section: Risk Trend & Summary Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Risk Trend Indicator */}
        <div className={`col-span-1 border rounded-2xl p-6 flex flex-col justify-between ${trend.bg} ${trend.border}`}>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider mb-2 opacity-80 flex items-center gap-2">
              <Activity className="w-4 h-4" /> AI Risk Trend
            </h3>
            <p className="text-xs opacity-60 leading-relaxed mb-4">
              Based on the last 3 scans and confidence score progression. Note: This is an AI-assisted trend indicator, not a clinical diagnosis.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className={`p-3 rounded-full bg-black/20 ${trend.color}`}>
              <TrendIcon className="w-8 h-8" />
            </div>
            <div>
              <p className={`text-2xl font-bold font-syne ${trend.color}`}>{trend.text}</p>
              <p className="text-sm opacity-60">Calculated across {Math.min(3, data.total_scans)} recent scans</p>
            </div>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="col-span-1 lg:col-span-2 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col justify-center">
            <FileImage className="w-5 h-5 text-cyan-400 mb-2" />
            <p className="text-2xl font-bold text-white">{data.total_scans}</p>
            <p className="text-xs text-white/50 uppercase tracking-wider">Total Scans</p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col justify-center">
            <Brain className="w-5 h-5 text-purple-400 mb-2" />
            <p className="text-2xl font-bold text-white capitalize">{data.most_frequent_prediction.replace("_", " ")}</p>
            <p className="text-xs text-white/50 uppercase tracking-wider">Primary Finding</p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col justify-center">
            <Activity className="w-5 h-5 text-yellow-400 mb-2" />
            <p className="text-2xl font-bold text-white">{data.avg_confidence}%</p>
            <p className="text-xs text-white/50 uppercase tracking-wider">Avg AI Confidence</p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col justify-center">
            <FileText className="w-5 h-5 text-green-400 mb-2" />
            <p className="text-2xl font-bold text-white">{data.reports_generated}</p>
            <p className="text-xs text-white/50 uppercase tracking-wider">PDF Reports</p>
          </div>
        </div>
      </div>

      {/* Timeline Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="col-span-1 lg:col-span-1 bg-white/5 border border-white/10 rounded-2xl p-6">
          <h3 className="text-sm font-bold text-white/40 uppercase tracking-wider mb-4 flex items-center gap-2">
            <Calendar className="w-4 h-4" /> Clinical Timeline
          </h3>
          <div className="space-y-6">
            <div className="relative pl-6 border-l-2 border-cyan-500/30">
              <div className="absolute -left-[5px] top-1.5 w-2 h-2 rounded-full bg-cyan-400" />
              <p className="text-sm text-white/50 mb-1">First Scan Recorded</p>
              <p className="font-bold text-white">{new Date(data.first_scan_date).toLocaleDateString("en-IN", {day:'numeric', month:'long', year:'numeric'})}</p>
            </div>
            <div className="relative pl-6 border-l-2 border-cyan-500/30">
              <div className="absolute -left-[5px] top-1.5 w-2 h-2 rounded-full bg-cyan-400" />
              <p className="text-sm text-white/50 mb-1">Most Recent Scan</p>
              <p className="font-bold text-white">{new Date(data.last_scan_date).toLocaleDateString("en-IN", {day:'numeric', month:'long', year:'numeric'})}</p>
            </div>
          </div>
        </div>

        <div className="col-span-1 lg:col-span-2 bg-white/5 border border-white/10 rounded-2xl p-6">
          <h3 className="text-sm font-bold text-white/40 uppercase tracking-wider mb-4">Tumor Confidence Over Time</h3>
          <div className="h-48 w-full">
            {chartData.length > 1 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorConf" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#22d3ee" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" stroke="#ffffff40" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis hide domain={[0, 100]} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: "#18181b", border: "1px solid #3f3f46", borderRadius: "8px", fontSize: "12px" }}
                    formatter={(value: any) => [`${value}%`, "Confidence"]}
                    labelStyle={{ color: "#a1a1aa", marginBottom: "4px" }}
                  />
                  <Area type="monotone" dataKey="confidence" stroke="#22d3ee" strokeWidth={3} fillOpacity={1} fill="url(#colorConf)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-white/30 text-sm">Need at least 2 scans to visualize trend.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
