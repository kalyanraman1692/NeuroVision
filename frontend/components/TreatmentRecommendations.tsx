"use client";

import { useState } from "react";
import { Stethoscope, Loader2, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";

export default function TreatmentRecommendations({ scanId }: { scanId: string }) {
  const [recommendations, setRecommendations] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const fetchRecommendations = async () => {
    setIsLoading(true);
    setRecommendations(null);
    try {
      const res = await api.get(`/predict/${scanId}/recommendations`);
      setRecommendations(res.data.recommendations);
    } catch (err) {
      console.error(err);
      setRecommendations("Failed to generate recommendations. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mt-6 bg-white/5 border border-white/10 rounded-xl p-5">
      <div className="flex justify-between items-center mb-4">
        <h3 className="font-syne font-bold text-lg flex items-center gap-2">
          <Stethoscope className="w-5 h-5 text-cyan-400" /> AI Treatment Recommendations
        </h3>
        
        {!recommendations && !isLoading && (
          <button 
            onClick={fetchRecommendations}
            className="bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400 border border-cyan-500/50 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
          >
            Generate Plan
          </button>
        )}
        
        {recommendations && !isLoading && (
          <button 
            onClick={fetchRecommendations}
            className="text-white/40 hover:text-white transition-colors"
            title="Regenerate"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        )}
      </div>

      {isLoading && (
        <div className="flex flex-col items-center justify-center py-6 text-white/50">
          <Loader2 className="w-6 h-6 animate-spin text-cyan-400 mb-2" />
          <p className="text-sm">Analyzing clinical profile...</p>
        </div>
      )}

      {recommendations && (
        <div className="bg-black/30 border border-white/5 rounded-lg p-4">
          <p className="text-sm text-white/80 leading-relaxed whitespace-pre-wrap">{recommendations}</p>
        </div>
      )}
      
      {!recommendations && !isLoading && (
        <p className="text-sm text-white/40 text-center py-4">Click "Generate Plan" to build a personalized clinical path.</p>
      )}
    </div>
  );
}
