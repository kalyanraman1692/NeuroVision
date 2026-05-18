"use client";

import { useState, useEffect, useRef } from "react";
import { Mic, MicOff } from "lucide-react";
import { useRouter } from "next/navigation";

// Extend window interface for SpeechRecognition
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

export default function VoiceController() {
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState<any>(null);
  const router = useRouter();
  // Use ref so recognition.onresult always calls the latest version
  const commandRef = useRef<(cmd: string) => void>(() => {});
  commandRef.current = (command: string) => {
    if (command.includes("dashboard") || command.includes("go to home")) router.push("/dashboard");
    else if (command.includes("patient") || command.includes("history")) router.push("/patients");
    else if (command.includes("settings")) router.push("/settings");
    else if (command.includes("new scan") || command.includes("upload")) router.push("/dashboard?new=true");
    else if (command.includes("stop listening")) toggleListening();
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        const reco = new SpeechRecognition();
        reco.continuous = true;
        reco.interimResults = false;
        reco.lang = "en-US";
        reco.onresult = (event: any) => {
          const command = event.results[event.results.length - 1][0].transcript.toLowerCase().trim();
          commandRef.current(command);
        };
        reco.onerror = (event: any) => {
          console.error("Speech recognition error", event.error);
          setIsListening(false);
        };
        setRecognition(reco);
      }
    }
  }, []); // runs once — no deps needed

  const toggleListening = () => {
    if (isListening) {
      recognition?.stop();
      setIsListening(false);
    } else {
      recognition?.start();
      setIsListening(true);
    }
  };

  if (!recognition) return null;

  return (
    <button 
      onClick={toggleListening}
      className={`relative p-2 rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-cyan-500 ${isListening ? 'text-red-400 bg-red-500/10' : 'text-white/60 hover:text-white hover:bg-white/5'}`}
      title={isListening ? "Stop Voice Commands" : "Start Voice Commands"}
      aria-label="Toggle Voice Commands"
    >
      {isListening ? (
        <>
          <Mic className="w-5 h-5" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full animate-ping"></span>
        </>
      ) : (
        <MicOff className="w-5 h-5" />
      )}
    </button>
  );
}
