"use client";

import { useState } from "react";
import { MessageSquarePlus, AlertCircle, CheckCircle, FileText } from "lucide-react";
import { api } from "@/lib/api";

export default function DoctorReviewPanel({ scanId }: { scanId: string }) {
  const [feedback, setFeedback] = useState("");
  const [notes, setNotes] = useState("");
  const [prescription, setPrescription] = useState("");
  const [needsSecondOpinion, setNeedsSecondOpinion] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setSuccess(false);
    try {
      await api.put(`/predict/${scanId}/review`, {
        doctor_feedback: feedback || null,
        needs_second_opinion: needsSecondOpinion,
        notes: notes || null,
        prescription: prescription || null
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
      setNotes("");
    } catch (err) {
      console.error("Failed to submit review", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mt-6 bg-white/5 border border-white/10 rounded-xl p-5">
      <h3 className="font-syne font-bold text-lg mb-4 flex items-center gap-2">
        <MessageSquarePlus className="w-5 h-5 text-cyan-400" /> Doctor Notes & Second Opinion
      </h3>
      
      <div className="space-y-4 text-sm">
        <div>
          <label className="text-white/60 mb-2 block">AI Prediction Feedback</label>
          <div className="flex gap-3">
            {['correct', 'incorrect', 'uncertain'].map(opt => (
              <button
                key={opt}
                onClick={() => setFeedback(opt)}
                className={`flex-1 py-2 rounded-lg border capitalize transition-colors ${
                  feedback === opt 
                    ? 'bg-cyan-500/20 border-cyan-500 text-cyan-400 font-bold'
                    : 'bg-black/50 border-white/10 text-white/60 hover:bg-white/5'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-white/60 mb-2 flex items-center gap-2">
            <FileText className="w-4 h-4" /> Clinical Notes
          </label>
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Add any specific clinical observations, biopsy plans, or notes for the report..."
            className="w-full bg-black/50 border border-white/10 rounded-lg p-3 text-white focus:border-cyan-500 outline-none h-24 resize-none mb-4"
          />
        </div>

        <div>
          <label className="text-white/60 mb-2 flex items-center gap-2 text-cyan-400">
            <FileText className="w-4 h-4" /> Medical Prescription / Patient Plan
          </label>
          <textarea
            value={prescription}
            onChange={e => setPrescription(e.target.value)}
            placeholder="Write official prescription and treatment plan visible to the patient..."
            className="w-full bg-cyan-900/10 border border-cyan-500/30 rounded-lg p-3 text-cyan-50 focus:border-cyan-500 outline-none h-24 resize-none"
          />
        </div>

        <div className="flex items-center gap-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3">
          <input
            type="checkbox"
            id="second-opinion"
            checked={needsSecondOpinion}
            onChange={e => setNeedsSecondOpinion(e.target.checked)}
            className="w-4 h-4 rounded bg-black/50 border border-white/20 text-cyan-500 focus:ring-0 focus:ring-offset-0"
          />
          <label htmlFor="second-opinion" className="text-yellow-500 flex items-center gap-2 cursor-pointer">
            <AlertCircle className="w-4 h-4" /> Flag for Second Opinion / Radiologist Review
          </label>
        </div>

        <div className="pt-2 flex justify-end items-center gap-4">
          {success && <span className="text-green-400 flex items-center gap-1"><CheckCircle className="w-4 h-4"/> Saved!</span>}
          <button
            onClick={handleSubmit}
            disabled={isSubmitting || (!feedback && !notes && !needsSecondOpinion)}
            className="bg-cyan-500 hover:bg-cyan-400 text-black font-bold py-2 px-6 rounded-lg disabled:opacity-50 transition-all"
          >
            {isSubmitting ? "Saving..." : "Save Review"}
          </button>
        </div>
      </div>
    </div>
  );
}
