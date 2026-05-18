"use client";

import { useState } from "react";
import { MessageCircle, Send, Loader2 } from "lucide-react";
import { api } from "@/lib/api";

export default function ReportQAPanel({ scanId }: { scanId: string }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleAsk = async () => {
    if (!question.trim()) return;
    setIsLoading(true);
    setAnswer(null);
    try {
      const res = await api.post(`/reports/${scanId}/qa`, { question });
      setAnswer(res.data.answer);
    } catch (err) {
      console.error(err);
      setAnswer("Failed to get an answer. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mt-6 bg-white/5 border border-white/10 rounded-xl p-5">
      <h3 className="font-syne font-bold text-lg mb-4 flex items-center gap-2">
        <MessageCircle className="w-5 h-5 text-cyan-400" /> Ask AI About This Scan
      </h3>
      
      <div className="flex gap-2 mb-4">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="E.g. What does a 98% confidence score mean for this patient?"
          className="flex-1 bg-black/50 border border-white/10 rounded-lg p-3 text-sm text-white focus:border-cyan-500 outline-none"
          onKeyDown={(e) => e.key === 'Enter' && handleAsk()}
        />
        <button
          onClick={handleAsk}
          disabled={!question.trim() || isLoading}
          className="bg-cyan-500 hover:bg-cyan-400 text-black px-4 rounded-lg flex items-center gap-2 transition-colors disabled:opacity-50"
        >
          {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>

      {answer && (
        <div className="bg-cyan-500/10 border border-cyan-500/20 p-4 rounded-lg">
          <p className="text-sm text-white/80 leading-relaxed whitespace-pre-wrap">{answer}</p>
        </div>
      )}
    </div>
  );
}
