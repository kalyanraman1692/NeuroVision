"use client";

import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from "recharts";
import {
  BarChart3, TrendingUp, BrainCircuit, Activity, RefreshCw,
  Loader2, Target, ShieldAlert, CheckCircle2
} from "lucide-react";
import { api } from "@/lib/api";
import AppLayout from "@/components/AppLayout";

const COLORS = ["#ef4444", "#f59e0b", "#8b5cf6", "#22c55e"];
const TUMOR_LABELS: Record<string, string> = {
  glioma: "Glioma",
  meningioma: "Meningioma",
  pituitary: "Pituitary",
  no_tumor: "No Tumor",
};

const TOOLTIP_STYLE = {
  contentStyle: { backgroundColor: "#09090b", borderColor: "#22d3ee33", color: "#fff", borderRadius: 8 },
  itemStyle: { color: "#22d3ee" },
};

interface AnalyticsSummary {
  total_scans: number;
  tumor_detected_count: number;
  no_tumor_count: number;
  avg_confidence: number;
  scans_this_month: number;
  tumor_distribution: Record<string, number>;
}

interface MonthlyPoint { year: number; month: number; scans: number; }

interface DashboardData {
  avg_ai_confidence: number;
  tumor_distribution: Record<string, number>;
  monthly_volume: MonthlyPoint[];
  doctor_feedback_stats: Record<string, number>;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function StatCard({ label, value, sub, icon: Icon, color }: {
  label: string; value: string | number; sub?: string;
  icon: React.ElementType; color: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white/5 border border-white/10 rounded-2xl p-5 flex items-start gap-4"
    >
      <div className={`p-2.5 rounded-xl ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-xs text-white/50 mt-0.5">{label}</p>
        {sub && <p className="text-xs text-white/30 mt-1">{sub}</p>}
      </div>
    </motion.div>
  );
}

export default function AnalyticsPage() {
  const { t } = useTranslation();
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Stable ref so interval never needs to re-register
  const fetchRef = useRef(async (showRefreshing = false) => {
    if (showRefreshing) setRefreshing(true);
    try {
      const [summaryRes, dashRes] = await Promise.all([
        api.get<AnalyticsSummary>("/analytics/summary"),
        api.get<DashboardData>("/analytics/dashboard"),
      ]);
      setSummary(summaryRes.data);
      setDashboard(dashRes.data);
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Analytics fetch failed:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  });
  const fetchData = fetchRef.current;

  // Initial load + poll every 30 seconds — stable, no dep array churn
  useEffect(() => {
    void fetchData();
    const interval = setInterval(() => void fetchData(), 30_000);
    return () => clearInterval(interval);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Build pie chart data — always include all 4 categories, even at 0
  const FIXED_CLASSES = [
    { key: "glioma",      name: "Glioma",     color: "#ef4444" },
    { key: "meningioma",  name: "Meningioma", color: "#f59e0b" },
    { key: "pituitary",   name: "Pituitary",  color: "#8b5cf6" },
    { key: "no_tumor",    name: "No Tumor",   color: "#22c55e" },
  ];
  const pieData = FIXED_CLASSES.map(c => ({
    name: c.name,
    value: summary?.tumor_distribution?.[c.key] ?? 0,
    color: c.color,
  }));

  // Build monthly bar chart from dashboard
  const monthlyData = dashboard
    ? dashboard.monthly_volume.map(m => ({
        name: MONTH_NAMES[m.month - 1],
        scans: m.scans,
      }))
    : [];

  // Feedback stats
  const feedbackData = dashboard
    ? [
        { name: "Correct", value: dashboard.doctor_feedback_stats.correct ?? 0, fill: "#22c55e" },
        { name: "Incorrect", value: dashboard.doctor_feedback_stats.incorrect ?? 0, fill: "#ef4444" },
        { name: "Uncertain", value: dashboard.doctor_feedback_stats.uncertain ?? 0, fill: "#f59e0b" },
      ]
    : [];

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold font-syne flex items-center gap-3">
              <BarChart3 className="text-cyan-400" /> {t("Clinical Analytics")}
            </h1>
            <p className="text-white/60 mt-1">Live scan volumes, tumor distributions & AI performance. Auto-refreshes every 30s.</p>
          </div>
          <div className="flex items-center gap-3">
            {lastUpdated && (
              <span className="text-xs text-white/30">
                Updated {lastUpdated.toLocaleTimeString()}
              </span>
            )}
            <button
              onClick={() => fetchData(true)}
              disabled={refreshing}
              className="flex items-center gap-2 px-3 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-sm transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 gap-4">
            <Loader2 className="w-10 h-10 animate-spin text-cyan-400" />
            <p className="text-white/50">Loading live analytics...</p>
          </div>
        ) : (
          <>
            {/* Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Total Scans"
                value={summary?.total_scans ?? 0}
                icon={Activity}
                color="bg-cyan-500/20 text-cyan-400"
              />
              <StatCard
                label="Tumor Detected"
                value={summary?.tumor_detected_count ?? 0}
                sub={`${summary ? ((summary.tumor_detected_count / Math.max(summary.total_scans, 1)) * 100).toFixed(1) : 0}% of total`}
                icon={ShieldAlert}
                color="bg-red-500/20 text-red-400"
              />
              <StatCard
                label="Avg AI Confidence"
                value={`${((summary?.avg_confidence ?? 0) * 100).toFixed(1)}%`}
                icon={Target}
                color="bg-green-500/20 text-green-400"
              />
              <StatCard
                label="Scans This Month"
                value={summary?.scans_this_month ?? 0}
                icon={TrendingUp}
                color="bg-purple-500/20 text-purple-400"
              />
            </div>

            {/* Monthly Scans Analytics Table — full width */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
              <h3 className="font-bold mb-5 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-cyan-400" /> Total Scans by Month
              </h3>
              {monthlyData.length === 0 ? (
                <div className="py-12 text-center text-white/30 text-sm">No monthly data yet — process some scans first.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-xs uppercase text-white/40 border-b border-white/10">
                        <th className="pb-3 font-medium">Month</th>
                        <th className="pb-3 font-medium text-right">Total Scans</th>
                        <th className="pb-3 font-medium">Volume Bar</th>
                        <th className="pb-3 font-medium text-right">Share of 6-month Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {(() => {
                        const maxScans = Math.max(...monthlyData.map(m => m.scans), 1);
                        const totalAll = monthlyData.reduce((s, m) => s + m.scans, 0);
                        return monthlyData.map((m, i) => (
                          <tr key={i} className="hover:bg-white/[0.02] transition-colors">
                            <td className="py-3 pr-4 font-medium text-white/80 w-20">{m.name}</td>
                            <td className="py-3 text-right font-bold text-white w-24">{m.scans}</td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-2.5 bg-white/10 rounded-full overflow-hidden">
                                  <motion.div
                                    className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-500"
                                    initial={{ width: 0 }}
                                    animate={{ width: `${(m.scans / maxScans) * 100}%` }}
                                    transition={{ duration: 0.6, ease: 'easeOut', delay: i * 0.05 }}
                                  />
                                </div>
                              </div>
                            </td>
                            <td className="py-3 text-right text-white/60 text-sm w-28">
                              {totalAll > 0 ? ((m.scans / totalAll) * 100).toFixed(1) : '0.0'}%
                            </td>
                          </tr>
                        ));
                      })()}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-white/10">
                        <td className="pt-3 text-xs text-white/40 font-medium uppercase">6-Month Total</td>
                        <td className="pt-3 text-right font-bold text-cyan-400">{monthlyData.reduce((s, m) => s + m.scans, 0)}</td>
                        <td />
                        <td className="pt-3 text-right text-xs text-white/40">100%</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Tumor Distribution Pie */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                <h3 className="font-bold mb-5 flex items-center gap-2">
                  <BrainCircuit className="w-5 h-5 text-purple-400" /> Tumor Type Distribution
                </h3>
                {!summary ? (
                  <div className="h-64 flex items-center justify-center text-white/30 text-sm">
                    No scan data yet — predictions will appear here.
                  </div>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%" cy="50%"
                          innerRadius={55} outerRadius={85}
                          paddingAngle={pieData.some(d => d.value > 0) ? 4 : 0}
                          dataKey="value"
                          label={({ name, percent }) => (percent ?? 0) > 0.02 ? `${name} ${((percent ?? 0) * 100).toFixed(0)}%` : ""}
                          labelLine={false}
                        >
                          {pieData.map((entry, i) => (
                            <Cell key={i} fill={entry.color} fillOpacity={entry.value === 0 ? 0.25 : 1} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{ backgroundColor: "#09090b", borderColor: "#ffffff20", borderRadius: 8, color: "#fff" }}
                          formatter={(val: any, name: any) => [`${Number(val)} scan${Number(val) !== 1 ? "s" : ""}`, name]}
                        />
                        <Legend
                          formatter={(value, entry: any) => (
                            <span style={{ color: entry.color, opacity: entry.payload?.value === 0 ? 0.4 : 1 }}>
                              {value} {entry.payload?.value === 0 ? "(0)" : ""}
                            </span>
                          )}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Doctor Feedback Accuracy */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                <h3 className="font-bold mb-5 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-green-400" /> Doctor Feedback on AI
                </h3>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={feedbackData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#ffffff15" horizontal={false} />
                      <XAxis type="number" stroke="#ffffff60" tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="name" stroke="#ffffff60" tick={{ fontSize: 11 }} width={65} />
                      <Tooltip contentStyle={{ backgroundColor: "#09090b", borderColor: "#ffffff20", borderRadius: 8, color: "#fff" }} />
                      {feedbackData.map((entry, i) => (
                        <Bar key={i} dataKey="value" fill={entry.fill} radius={[0, 4, 4, 0]} />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Confidence breakdown by tumor type */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                <h3 className="font-bold mb-5 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-yellow-400" /> Scan Count by Tumor Type
                </h3>
                <div className="space-y-4">
                  {FIXED_CLASSES.map((cls) => {
                    const count = summary?.tumor_distribution?.[cls.key] ?? 0;
                    const total = summary?.total_scans ?? 1;
                    const pct = ((count / total) * 100).toFixed(1);
                    return (
                      <div key={cls.key}>
                        <div className="flex justify-between text-sm mb-1.5">
                          <span className="text-white/80">{cls.name}</span>
                          <span className="text-white/50">{count} scan{count !== 1 ? "s" : ""} ({pct}%)</span>
                        </div>
                        <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                          <motion.div
                            className="h-full rounded-full"
                            style={{ backgroundColor: cls.color }}
                            initial={{ width: 0 }}
                            animate={{ width: count === 0 ? "0%" : `${pct}%` }}
                            transition={{ duration: 0.6, ease: "easeOut" }}
                          />
                        </div>
                      </div>
                    );
                  })}
                  {!summary && (
                    <p className="text-white/30 text-sm text-center py-8">No predictions yet.</p>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
