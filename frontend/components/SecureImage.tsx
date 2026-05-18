"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { Loader2 } from "lucide-react";

interface SecureImageProps {
  src: string;
  alt: string;
  className?: string;
}

// Module-level cache: src URL -> blob object URL
// Persists across renders; avoids re-fetching the same image
const imageCache = new Map<string, string>();

export default function SecureImage({ src, alt, className }: SecureImageProps) {
  const [imgUrl, setImgUrl] = useState<string | null>(() => imageCache.get(src) ?? null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!src) return;
    // Already cached — nothing to do
    if (imageCache.has(src)) {
      setImgUrl(imageCache.get(src)!);
      return;
    }

    let cancelled = false;
    const fetchImage = async () => {
      try {
        const urlPath = src.startsWith("http")
          ? new URL(src).pathname.replace("/api/v1", "")
          : src.replace("/api/v1", "");
        const res = await api.get(urlPath, { responseType: "blob" });
        if (cancelled) return;
        const objectUrl = URL.createObjectURL(res.data);
        imageCache.set(src, objectUrl);
        setImgUrl(objectUrl);
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load secure image", err);
          setError(true);
        }
      }
    };

    void fetchImage();
    return () => { cancelled = true; };
    // Note: we intentionally do NOT revoke cached blob URLs so they stay fast
  }, [src]);

  if (error) {
    return (
      <div className={`flex items-center justify-center bg-white/5 text-white/40 text-xs text-center p-4 ${className}`}>
        Failed to load {alt}
      </div>
    );
  }

  if (!imgUrl) {
    return (
      <div className={`flex items-center justify-center bg-white/5 ${className}`}>
        <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
      </div>
    );
  }

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={imgUrl} alt={alt} className={className} loading="lazy" decoding="async" />;
}
