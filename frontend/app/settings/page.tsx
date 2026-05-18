"use client";
import AppLayout from "@/components/AppLayout";
import { Settings, User, Shield, Sliders, Lock, CheckCircle2, AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { useTranslation } from "react-i18next";

export default function SettingsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState("profile");

  // Change password state
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwSuccess, setPwSuccess] = useState("");
  const [pwError, setPwError] = useState("");

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwSuccess(""); setPwError("");
    if (newPw !== confirmPw) { setPwError("New passwords do not match."); return; }
    if (newPw.length < 8) { setPwError("New password must be at least 8 characters."); return; }
    setPwLoading(true);
    try {
      await api.post("/auth/change-password", {
        current_password: currentPw,
        new_password: newPw,
      });
      setPwSuccess("Password changed successfully!");
      setCurrentPw(""); setNewPw(""); setConfirmPw("");
    } catch (err: any) {
      setPwError(err.response?.data?.detail || "Failed to change password.");
    } finally {
      setPwLoading(false);
    }
  };

  const pwStrength = () => {
    if (!newPw) return null;
    const score = [newPw.length >= 8, /[A-Z]/.test(newPw), /[0-9]/.test(newPw), /[^A-Za-z0-9]/.test(newPw)].filter(Boolean).length;
    if (score <= 1) return { label: "Weak", color: "bg-red-500", width: "w-1/4" };
    if (score === 2) return { label: "Fair", color: "bg-yellow-500", width: "w-2/4" };
    if (score === 3) return { label: "Good", color: "bg-blue-500", width: "w-3/4" };
    return { label: "Strong", color: "bg-green-500", width: "w-full" };
  };

  const strength = pwStrength();

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="mb-6">
          <h1 className="text-3xl font-bold font-syne flex items-center gap-3">
            <Settings className="text-cyan-400" /> {t("Settings")}
          </h1>
          <p className="text-white/60 mt-2">Manage your account, security, and application preferences.</p>
        </header>

        <div className="flex flex-col md:flex-row gap-8">
          <div className="w-full md:w-64 flex flex-col gap-2 shrink-0">
            <button onClick={() => setTab("profile")} className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${tab === "profile" ? "bg-cyan-500/10 text-cyan-400 font-bold" : "text-white/60 hover:bg-white/5 hover:text-white"}`}><User className="w-5 h-5" /> {t("Profile")}</button>
            <button onClick={() => setTab("security")} className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${tab === "security" ? "bg-cyan-500/10 text-cyan-400 font-bold" : "text-white/60 hover:bg-white/5 hover:text-white"}`}><Shield className="w-5 h-5" /> {t("Security")}</button>
            <button onClick={() => setTab("preferences")} className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${tab === "preferences" ? "bg-cyan-500/10 text-cyan-400 font-bold" : "text-white/60 hover:bg-white/5 hover:text-white"}`}><Sliders className="w-5 h-5" /> {t("Preferences")}</button>
          </div>

          <div className="flex-1 bg-white/5 border border-white/10 rounded-2xl p-8">
            {tab === "profile" && (
              <div className="space-y-6">
                <h2 className="text-xl font-bold border-b border-white/10 pb-4">Profile Information</h2>
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">First Name</label>
                    <input type="text" defaultValue="Sarah" className="w-full bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-cyan-500 transition-colors" />
                  </div>
                  <div>
                    <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Last Name</label>
                    <input type="text" defaultValue="Chen" className="w-full bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-cyan-500 transition-colors" />
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Specialty</label>
                    <input type="text" defaultValue="Lead Neurologist" className="w-full bg-black/50 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-cyan-500 transition-colors" />
                  </div>
                </div>
                <button className="px-6 py-2 bg-cyan-500 text-black font-bold rounded-lg hover:bg-cyan-400 transition-colors">Save Changes</button>
              </div>
            )}

            {tab === "security" && (
              <div className="space-y-8">
                <h2 className="text-xl font-bold border-b border-white/10 pb-4">Security Settings</h2>

                {/* Change Password */}
                <div className="space-y-4">
                  <h3 className="font-bold flex items-center gap-2"><Lock className="w-4 h-4 text-cyan-400" /> Change Password</h3>
                  <form onSubmit={handleChangePassword} className="space-y-4">
                    {/* Current */}
                    <div>
                      <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Current Password</label>
                      <div className="relative">
                        <input
                          type={showCurrent ? "text" : "password"}
                          value={currentPw}
                          onChange={e => setCurrentPw(e.target.value)}
                          required
                          placeholder="Enter your current password"
                          className="w-full bg-black/50 border border-white/10 rounded-lg p-3 pr-10 text-white outline-none focus:border-cyan-500 transition-colors"
                        />
                        <button type="button" onClick={() => setShowCurrent(!showCurrent)} className="absolute right-3 top-3.5 text-white/30 hover:text-white/60">
                          {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    {/* New */}
                    <div>
                      <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">New Password</label>
                      <div className="relative">
                        <input
                          type={showNew ? "text" : "password"}
                          value={newPw}
                          onChange={e => setNewPw(e.target.value)}
                          required
                          placeholder="At least 8 characters"
                          className="w-full bg-black/50 border border-white/10 rounded-lg p-3 pr-10 text-white outline-none focus:border-cyan-500 transition-colors"
                        />
                        <button type="button" onClick={() => setShowNew(!showNew)} className="absolute right-3 top-3.5 text-white/30 hover:text-white/60">
                          {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {strength && (
                        <div className="mt-2">
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-white/40">Password strength</span>
                            <span className={strength.color.replace("bg-", "text-")}>{strength.label}</span>
                          </div>
                          <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full transition-all ${strength.color} ${strength.width}`} />
                          </div>
                        </div>
                      )}
                    </div>
                    {/* Confirm */}
                    <div>
                      <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Confirm New Password</label>
                      <input
                        type="password"
                        value={confirmPw}
                        onChange={e => setConfirmPw(e.target.value)}
                        required
                        placeholder="Re-enter new password"
                        className={`w-full bg-black/50 border rounded-lg p-3 text-white outline-none transition-colors ${
                          confirmPw && confirmPw !== newPw ? "border-red-500/50" : "border-white/10 focus:border-cyan-500"
                        }`}
                      />
                    </div>

                    {/* Feedback */}
                    {pwError && (
                      <div className="flex items-center gap-2 text-sm text-red-400 bg-red-500/10 border border-red-500/20 p-3 rounded-lg">
                        <AlertCircle className="w-4 h-4 shrink-0" /> {pwError}
                      </div>
                    )}
                    {pwSuccess && (
                      <div className="flex items-center gap-2 text-sm text-green-400 bg-green-500/10 border border-green-500/20 p-3 rounded-lg">
                        <CheckCircle2 className="w-4 h-4 shrink-0" /> {pwSuccess}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={pwLoading || !currentPw || !newPw || !confirmPw}
                      className="px-6 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-black font-bold rounded-lg flex items-center gap-2 disabled:opacity-50 transition-colors"
                    >
                      {pwLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                      {pwLoading ? "Changing..." : "Change Password"}
                    </button>
                  </form>
                </div>

                <div className="border-t border-white/10 pt-6">
                  <div className="p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
                    <h3 className="font-bold text-yellow-500 mb-1">Two-Factor Authentication (2FA)</h3>
                    <p className="text-sm text-yellow-500/70 mb-4">Add an extra layer of security to your clinical account.</p>
                    <button className="px-4 py-2 bg-yellow-500 hover:bg-yellow-400 text-black font-bold rounded-lg text-sm transition-colors">Enable 2FA</button>
                  </div>
                </div>
              </div>
            )}

            {tab === "preferences" && (
              <div className="space-y-6">
                <h2 className="text-xl font-bold border-b border-white/10 pb-4">Application Preferences</h2>
                <div>
                  <label className="text-sm text-white/80 font-bold mb-2 block">Default AI Confidence Threshold</label>
                  <p className="text-xs text-white/50 mb-4">Scans below this confidence level will trigger a Low Confidence Alert.</p>
                  <input type="range" min="50" max="99" defaultValue="70" className="w-full" />
                  <div className="flex justify-between text-xs text-white/40 mt-2"><span>50%</span><span>70% (Current)</span><span>99%</span></div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
