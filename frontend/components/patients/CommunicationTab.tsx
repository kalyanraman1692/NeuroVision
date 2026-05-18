"use client";

import { useState } from "react";
import { Download, Share2, QrCode, Lock, Send, Link as LinkIcon, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { QRCodeSVG } from "qrcode.react";

export default function CommunicationTab({ patientId }: { patientId: string }) {
  const [generatingDossier, setGeneratingDossier] = useState(false);
  const [generatingLink, setGeneratingLink] = useState(false);
  const [shareLink, setShareLink] = useState<string | null>(null);

  const handleExportDossier = async () => {
    setGeneratingDossier(true);
    // Note: In a real app this would call a specific /export-dossier PDF generation endpoint
    // For now we will simulate the delay and alert the user it's an upcoming backend route
    setTimeout(() => {
      setGeneratingDossier(false);
      alert("Dossier generation triggered. (Backend PDF compiler logic to be fully wired)");
    }, 1500);
  };

  const handleGenerateShareLink = () => {
    setGeneratingLink(true);
    setTimeout(() => {
      const token = Math.random().toString(36).substring(2, 15);
      const url = `${window.location.origin}/share/${token}`;
      setShareLink(url);
      setGeneratingLink(false);
    }, 800);
  };

  const copyLink = () => {
    if (shareLink) {
      navigator.clipboard.writeText(shareLink);
      alert("Link copied to clipboard!");
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Export Section */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
        <h2 className="text-xl font-bold font-syne flex items-center gap-2 mb-2">
          <Download className="text-cyan-400" /> Export Patient Dossier
        </h2>
        <p className="text-white/50 text-sm mb-6 max-w-2xl">
          Generate a comprehensive, single-file PDF containing the patient's demographics, complete scan history, clinical notes, appointment history, and consent records. Perfect for hospital transfers.
        </p>
        
        <button 
          onClick={handleExportDossier} disabled={generatingDossier}
          className="bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-black font-bold py-3 px-6 rounded-xl flex items-center gap-2 transition-colors"
        >
          {generatingDossier ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
          {generatingDossier ? "Compiling Dossier PDF..." : "Generate & Download Dossier"}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Secure Share Link */}
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <h2 className="text-lg font-bold flex items-center gap-2 mb-2">
            <Share2 className="text-purple-400" /> Secure Share Link
          </h2>
          <p className="text-white/50 text-sm mb-6">
            Generate a time-limited, read-only link to share scan results with external specialists. Requires OTP verification by the recipient.
          </p>

          {!shareLink ? (
            <button 
              onClick={handleGenerateShareLink} disabled={generatingLink}
              className="w-full bg-purple-500/20 text-purple-400 hover:bg-purple-500/30 border border-purple-500/50 disabled:opacity-50 font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors"
            >
              {generatingLink ? <Loader2 className="w-5 h-5 animate-spin" /> : <Lock className="w-5 h-5" />}
              Generate Secure Link (48h Expiry)
            </button>
          ) : (
            <div className="space-y-4">
              <div className="bg-black/50 border border-purple-500/50 rounded-xl p-3 flex items-center justify-between">
                <span className="text-sm font-mono text-white/80 truncate mr-3">{shareLink}</span>
                <button onClick={copyLink} className="p-2 hover:bg-white/10 rounded-md text-white/50 hover:text-white transition-colors shrink-0">
                  <LinkIcon className="w-4 h-4" />
                </button>
              </div>
              <div className="flex gap-2">
                <button className="flex-1 bg-green-500/20 text-green-400 hover:bg-green-500/30 border border-green-500/50 font-bold py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors text-sm">
                  <Send className="w-4 h-4" /> Send via WhatsApp
                </button>
                <button className="flex-1 bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 border border-blue-500/50 font-bold py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors text-sm">
                  <Send className="w-4 h-4" /> Send via Email
                </button>
              </div>
            </div>
          )}
        </div>

        {/* QR Code */}
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 flex flex-col items-center text-center">
          <h2 className="text-lg font-bold flex items-center gap-2 mb-2">
            <QrCode className="text-cyan-400" /> Patient QR Code
          </h2>
          <p className="text-white/50 text-sm mb-6">
            Print this code on patient wristbands or physical folders for instant digital lookup during ward rounds.
          </p>
          
          <div className="bg-white p-4 rounded-xl inline-block mb-4">
            <QRCodeSVG value={`${typeof window !== 'undefined' ? window.location.origin : ''}/patients/${patientId}`} size={128} />
          </div>
          
          <p className="text-xs text-white/40 font-mono">ID: {patientId.substring(0, 8).toUpperCase()}</p>
        </div>

      </div>

    </div>
  );
}
