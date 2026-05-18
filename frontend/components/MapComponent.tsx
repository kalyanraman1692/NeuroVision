"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";

// Fix Leaflet marker icons issue in Next.js
import L from 'leaflet';

interface HeatmapData {
  city: string;
  lat: number;
  lng: number;
  glioma: number;
  meningioma: number;
  pituitary: number;
}

export default function MapComponent({ data }: { data: HeatmapData[] }) {
  useEffect(() => {
    // Delete L.Icon.Default.prototype._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: '/leaflet/marker-icon-2x.png',
      iconUrl: '/leaflet/marker-icon.png',
      shadowUrl: '/leaflet/marker-shadow.png',
    });
  }, []);

  return (
    <MapContainer center={[22.5937, 78.9629]} zoom={5} className="w-full h-full rounded-2xl border border-white/10 z-0">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      />
      {data.map((point, index) => {
        const total = point.glioma + point.meningioma + point.pituitary;
        const radius = Math.max(10, Math.min(30, total / 2));
        
        // Color based on most prevalent tumor
        let color = "#ef4444"; // Red for Glioma
        if (point.meningioma > point.glioma && point.meningioma > point.pituitary) color = "#eab308"; // Yellow for Meningioma
        if (point.pituitary > point.glioma && point.pituitary > point.meningioma) color = "#3b82f6"; // Blue for Pituitary

        return (
          <CircleMarker
            key={index}
            center={[point.lat, point.lng]}
            radius={radius}
            pathOptions={{ color, fillColor: color, fillOpacity: 0.6 }}
          >
            <Popup>
              <div className="text-zinc-900 font-inter">
                <h3 className="font-bold text-lg mb-1">{point.city}</h3>
                <p className="text-sm"><strong>Total Cases:</strong> {total}</p>
                <div className="mt-2 text-xs space-y-1">
                  <p><span className="w-2 h-2 inline-block bg-red-500 rounded-full mr-1"></span>Glioma: {point.glioma}</p>
                  <p><span className="w-2 h-2 inline-block bg-yellow-500 rounded-full mr-1"></span>Meningioma: {point.meningioma}</p>
                  <p><span className="w-2 h-2 inline-block bg-blue-500 rounded-full mr-1"></span>Pituitary: {point.pituitary}</p>
                </div>
              </div>
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
