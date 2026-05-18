"use client";

import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Map, AlertTriangle } from "lucide-react";
import dynamic from "next/dynamic";
import { api } from "@/lib/api";

const MapComponent = dynamic(() => import("@/components/MapComponent"), { ssr: false });

export default function HeatmapPage() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/analytics/heatmap")
      .then((res: any) => {
        setData(res.data.data);
        setLoading(false);
      })
      .catch((err: any) => {
        console.error("Heatmap fetch error:", err);
        setLoading(false);
      });
  }, []);

  return (
    <AppLayout>
      <div className="space-y-6 max-w-7xl mx-auto h-[calc(100vh-12rem)] flex flex-col">
        <header className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold font-syne flex items-center gap-3">
              <Map className="text-cyan-400" /> Regional Tumor Incidence Map
            </h1>
            <p className="text-white/60 mt-1">Geographical distribution of detected tumors across clinic network.</p>
          </div>
          <div className="bg-yellow-500/10 border border-yellow-500/30 px-3 py-2 rounded-lg flex items-center gap-2 text-yellow-500 text-sm font-medium">
            <AlertTriangle className="w-4 h-4" /> Demo Mode Data
          </div>
        </header>

        <div className="flex-1 bg-white/5 border border-white/10 rounded-2xl relative overflow-hidden flex">
          {loading ? (
            <div className="m-auto flex flex-col items-center">
              <div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin mb-4" />
              <p className="text-white/50">Loading regional data...</p>
            </div>
          ) : (
            <MapComponent data={data} />
          )}
        </div>
      </div>
    </AppLayout>
  );
}
