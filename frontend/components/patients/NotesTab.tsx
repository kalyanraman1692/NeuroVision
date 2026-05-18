"use client";

import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { 
  FileText, Mic, MicOff, Pin, Globe, Lock, Save, Loader2, Trash2 
} from "lucide-react";
import { api } from "@/lib/api";

interface Note {
  id: string;
  content: string;
  is_pinned: boolean;
  visibility: "internal" | "shared";
  created_at: string;
  author_id: string;
}

export default function NotesTab({ patientId }: { patientId: string }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // New Note State
  const [content, setContent] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [visibility, setVisibility] = useState<"internal" | "shared">("internal");
  
  // Speech Recognition State
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const fetchNotes = async () => {
    try {
      const res = await api.get(`/patients/${patientId}/notes`);
      setNotes(res.data);
    } catch (err) {
      console.error("Failed to fetch notes", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotes();
  }, [patientId]);

  // Setup Web Speech API
  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        
        recognition.onresult = (event: any) => {
          let currentTranscript = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            currentTranscript += event.results[i][0].transcript;
          }
          setContent(prev => {
            // Replace the last partial result with the new one
            const withoutLastPartial = prev.replace(/\s*\*[^*]+\*\s*$/, '');
            return withoutLastPartial + " " + currentTranscript;
          });
        };

        recognition.onerror = (event: any) => {
          console.error("Speech recognition error", event.error);
          setIsListening(false);
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = recognition;
      }
    }
  }, []);

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      if (recognitionRef.current) {
        recognitionRef.current.start();
        setIsListening(true);
      } else {
        alert("Speech recognition is not supported in this browser.");
      }
    }
  };

  const handleSaveNote = async () => {
    if (!content.trim()) return;
    setSaving(true);
    try {
      await api.post(`/patients/${patientId}/notes`, {
        content: content.replace(/\s*\*[^*]+\*\s*$/, '').trim(), // Clean any trailing partial text
        is_pinned: isPinned,
        visibility
      });
      setContent("");
      setIsPinned(false);
      setVisibility("internal");
      if (isListening) toggleListening();
      await fetchNotes();
    } catch (err) {
      alert("Failed to save note");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!confirm("Delete this clinical note?")) return;
    try {
      await api.delete(`/patients/${patientId}/notes/${noteId}`);
      fetchNotes();
    } catch (err) {
      alert("Failed to delete note");
    }
  };

  const handleTogglePin = async (note: Note) => {
    try {
      await api.patch(`/patients/${patientId}/notes/${note.id}`, { is_pinned: !note.is_pinned });
      fetchNotes();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <div className="p-8 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-cyan-400" /></div>;

  return (
    <div className="space-y-6">
      
      {/* New Note Editor */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
        <h3 className="text-sm font-bold text-white/40 uppercase tracking-wider mb-4 flex items-center gap-2">
          <FileText className="w-4 h-4" /> Add Clinical Note
        </h3>
        
        <div className="relative">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Type observations, recommendations, or click the mic to dictate..."
            className="w-full h-32 bg-black/50 border border-white/10 rounded-xl p-4 text-sm focus:ring-1 focus:ring-cyan-500 outline-none resize-none"
          />
          <button 
            onClick={toggleListening}
            className={`absolute bottom-4 right-4 p-2 rounded-full transition-colors ${
              isListening ? "bg-red-500/20 text-red-400 animate-pulse" : "bg-white/10 text-white/40 hover:bg-white/20 hover:text-white"
            }`}
            title={isListening ? "Stop dictation" : "Start voice dictation"}
          >
            {isListening ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          </button>
        </div>

        <div className="flex justify-between items-center mt-4">
          <div className="flex gap-4">
            <button 
              onClick={() => setIsPinned(!isPinned)}
              className={`flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-lg border transition-colors ${
                isPinned ? "bg-yellow-500/20 text-yellow-500 border-yellow-500/50" : "bg-transparent text-white/40 border-white/10 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Pin className="w-3 h-3" /> {isPinned ? "Pinned to Top" : "Pin Note"}
            </button>
            <div className="flex bg-black/50 rounded-lg p-1 border border-white/10">
              <button 
                onClick={() => setVisibility("internal")}
                className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-md transition-colors ${
                  visibility === "internal" ? "bg-white/10 text-white" : "text-white/40 hover:text-white/80"
                }`}
              >
                <Lock className="w-3 h-3" /> Internal
              </button>
              <button 
                onClick={() => setVisibility("shared")}
                className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-md transition-colors ${
                  visibility === "shared" ? "bg-cyan-500/20 text-cyan-400" : "text-white/40 hover:text-white/80"
                }`}
              >
                <Globe className="w-3 h-3" /> Shared
              </button>
            </div>
          </div>
          
          <button 
            onClick={handleSaveNote}
            disabled={saving || !content.trim()}
            className="bg-cyan-500 hover:bg-cyan-400 disabled:bg-white/10 disabled:text-white/30 text-black font-bold px-6 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Save className="w-4 h-4" /> Save Note</>}
          </button>
        </div>
      </div>

      {/* Notes List */}
      <div className="space-y-4">
        {notes.map(note => (
          <motion.div 
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} 
            key={note.id} 
            className={`bg-white/5 border rounded-2xl p-6 relative group ${
              note.is_pinned ? "border-yellow-500/50 bg-yellow-500/5" : "border-white/10 hover:border-white/20"
            }`}
          >
            <div className="flex justify-between items-start mb-3">
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-white/80">Dr. {note.author_id.substring(0,6)}...</span>
                <span className="text-xs text-white/40">• {new Date(note.created_at).toLocaleString()}</span>
              </div>
              <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => handleTogglePin(note)} className={`p-1.5 rounded-md hover:bg-white/10 ${note.is_pinned ? "text-yellow-500" : "text-white/40"}`}>
                  <Pin className="w-4 h-4" />
                </button>
                <button onClick={() => handleDeleteNote(note.id)} className="p-1.5 rounded-md hover:bg-red-500/20 text-white/40 hover:text-red-400">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <p className="text-white/80 text-sm leading-relaxed whitespace-pre-wrap">{note.content}</p>

            <div className="mt-4 pt-4 border-t border-white/5 flex gap-2">
              {note.is_pinned && <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold text-yellow-500 bg-yellow-500/10 px-2 py-0.5 rounded-full"><Pin className="w-3 h-3" /> Pinned</span>}
              <span className={`inline-flex items-center gap-1 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${note.visibility === "shared" ? "bg-cyan-500/10 text-cyan-400" : "bg-white/5 text-white/40"}`}>
                {note.visibility === "shared" ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />} {note.visibility}
              </span>
            </div>
          </motion.div>
        ))}
        {notes.length === 0 && <div className="text-center p-12 text-white/40">No clinical notes recorded yet.</div>}
      </div>

    </div>
  );
}
