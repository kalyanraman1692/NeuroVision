import { Info, AlertTriangle, ShieldCheck, HeartPulse, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface TumorInfo {
  type: string;
  causes: string;
  symptoms: string;
  risk_factors: string;
  treatment: string;
}

const TUMOR_DATA: Record<string, TumorInfo> = {
  glioma: {
    type: "Glioma",
    causes: "Arises from glial cells (astrocytes, oligodendrocytes, or ependymal cells) in the brain or spinal cord. Exact cause is unknown.",
    symptoms: "Headaches, nausea/vomiting, confusion, memory loss, personality changes, balance difficulties, urinary incontinence, vision problems, and speech difficulties.",
    risk_factors: "Age (more common in older adults), radiation exposure, and certain rare genetic disorders.",
    treatment: "Surgery, radiation therapy, chemotherapy, targeted drug therapy. Treatment depends on the tumor's grade and location.",
  },
  meningioma: {
    type: "Meningioma",
    causes: "Arises from the meninges (membranes surrounding the brain and spinal cord). Often slow-growing.",
    symptoms: "Changes in vision, headaches that worsen over time, hearing loss, memory loss, seizures, and weakness in arms or legs.",
    risk_factors: "Radiation treatment, female hormones (more common in women), and inherited nervous system disorders (e.g., neurofibromatosis type 2).",
    treatment: "Observation (for slow-growing asymptomatic tumors), surgery, radiation therapy, and radiosurgery.",
  },
  pituitary: {
    type: "Pituitary Tumor",
    causes: "Abnormal growth in the pituitary gland. Most are benign adenomas.",
    symptoms: "Hormone deficiencies (fatigue, weakness, sexual dysfunction) or excess, vision loss (especially peripheral), headaches, and changes in facial features/body weight.",
    risk_factors: "Family history of certain hereditary conditions (e.g., Multiple Endocrine Neoplasia type 1).",
    treatment: "Surgery (often transsphenoidal), medication to block/correct hormone levels, and radiation therapy.",
  },
  no_tumor: {
    type: "No Tumor Detected",
    causes: "N/A",
    symptoms: "N/A",
    risk_factors: "N/A",
    treatment: "Regular follow-ups as recommended by your physician. Continue healthy lifestyle practices.",
  }
};

export default function TumorInfoPanel({ prediction }: { prediction: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const info = TUMOR_DATA[prediction] || TUMOR_DATA["no_tumor"];

  if (prediction === "no_tumor") return null;

  return (
    <div className="mt-6 bg-white/5 border border-white/10 rounded-xl overflow-hidden">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full p-4 flex items-center justify-between hover:bg-white/5 transition-colors"
      >
        <div className="flex items-center gap-3">
          <Info className="w-5 h-5 text-cyan-400" />
          <h3 className="font-syne font-bold text-lg">Clinical Information: {info.type}</h3>
        </div>
        {isOpen ? <ChevronUp className="w-5 h-5 text-white/50" /> : <ChevronDown className="w-5 h-5 text-white/50" />}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-white/10"
          >
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-white/80">
              <div className="bg-white/5 rounded-lg p-3 border border-white/5">
                <h4 className="flex items-center gap-2 font-bold text-cyan-400 mb-2">
                  <HeartPulse className="w-4 h-4" /> Causes & Origin
                </h4>
                <p className="leading-relaxed text-white/70">{info.causes}</p>
              </div>
              <div className="bg-white/5 rounded-lg p-3 border border-white/5">
                <h4 className="flex items-center gap-2 font-bold text-yellow-400 mb-2">
                  <AlertTriangle className="w-4 h-4" /> Common Symptoms
                </h4>
                <p className="leading-relaxed text-white/70">{info.symptoms}</p>
              </div>
              <div className="bg-white/5 rounded-lg p-3 border border-white/5">
                <h4 className="flex items-center gap-2 font-bold text-orange-400 mb-2">
                  <AlertTriangle className="w-4 h-4" /> Risk Factors
                </h4>
                <p className="leading-relaxed text-white/70">{info.risk_factors}</p>
              </div>
              <div className="bg-white/5 rounded-lg p-3 border border-white/5">
                <h4 className="flex items-center gap-2 font-bold text-green-400 mb-2">
                  <ShieldCheck className="w-4 h-4" /> Typical Treatment
                </h4>
                <p className="leading-relaxed text-white/70">{info.treatment}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
