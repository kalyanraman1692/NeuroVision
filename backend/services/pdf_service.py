import os
import uuid
from datetime import datetime
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from backend.config import settings

TUMOR_DATA = {
    "glioma": {
        "type": "Glioma",
        "causes": "Arises from glial cells (astrocytes, oligodendrocytes, or ependymal cells) in the brain or spinal cord. Exact cause is unknown.",
        "symptoms": "Headaches, nausea/vomiting, confusion, memory loss, personality changes, balance difficulties, urinary incontinence, vision problems, and speech difficulties.",
        "risk_factors": "Age (more common in older adults), radiation exposure, and certain rare genetic disorders.",
        "treatment": "Surgery, radiation therapy, chemotherapy, targeted drug therapy. Treatment depends on the tumor's grade and location.",
    },
    "meningioma": {
        "type": "Meningioma",
        "causes": "Arises from the meninges (membranes surrounding the brain and spinal cord). Often slow-growing.",
        "symptoms": "Changes in vision, headaches that worsen over time, hearing loss, memory loss, seizures, and weakness in arms or legs.",
        "risk_factors": "Radiation treatment, female hormones (more common in women), and inherited nervous system disorders.",
        "treatment": "Observation (for slow-growing asymptomatic tumors), surgery, radiation therapy, and radiosurgery.",
    },
    "pituitary": {
        "type": "Pituitary Tumor",
        "causes": "Abnormal growth in the pituitary gland. Most are benign adenomas.",
        "symptoms": "Hormone deficiencies or excess, vision loss (especially peripheral), headaches, and changes in facial features/body weight.",
        "risk_factors": "Family history of certain hereditary conditions (e.g., Multiple Endocrine Neoplasia type 1).",
        "treatment": "Surgery (often transsphenoidal), medication to block/correct hormone levels, and radiation therapy.",
    },
    "no_tumor": {
        "type": "No Tumor Detected",
        "causes": "N/A",
        "symptoms": "N/A",
        "risk_factors": "N/A",
        "treatment": "Regular follow-ups as recommended by your physician. Continue healthy lifestyle practices.",
    }
}

class PDFService:
    def __init__(self):
        self.storage_path = settings.STORAGE_PATH
        if not os.path.exists(self.storage_path):
            os.makedirs(self.storage_path, exist_ok=True)
            
    def generate_report(self, scan, patient_name: str, patient_id: str, explanation: str = "", recommendations: str = "") -> tuple[str, str]:
        report_number = f"NV-{datetime.now().year}-{str(uuid.uuid4())[:8].upper()}"
        filename = f"{report_number}.pdf"
        filepath = os.path.join(self.storage_path, filename)
        
        doc = SimpleDocTemplate(filepath, pagesize=letter)
        styles = getSampleStyleSheet()
        story = []
        
        # Header
        header_style = ParagraphStyle(
            'Header',
            parent=styles['Heading1'],
            fontSize=24,
            textColor=colors.HexColor('#00AAFF'),
            spaceAfter=30
        )
        story.append(Paragraph("NeuroVision - Radiology Report", header_style))
        
        # Patient Info
        info_style = styles["Normal"]
        story.append(Paragraph(f"<b>Report Number:</b> {report_number}", info_style))
        story.append(Paragraph(f"<b>Date:</b> {datetime.now().strftime('%Y-%m-%d %H:%M')}", info_style))
        story.append(Paragraph(f"<b>Patient Name:</b> {patient_name}", info_style))
        story.append(Paragraph(f"<b>Patient ID:</b> {patient_id}", info_style))
        story.append(Spacer(1, 20))
        
        # Results
        pred_value = scan.prediction.value if hasattr(scan.prediction, 'value') else str(scan.prediction)
        pred_color = '#FF4D6D' if pred_value != 'no_tumor' else '#00D68F'
        result_style = ParagraphStyle(
            'Result',
            parent=styles['Heading2'],
            fontSize=18,
            textColor=colors.HexColor(pred_color)
        )
        
        story.append(Paragraph(f"AI Prediction: {pred_value.replace('_', ' ').title()}", result_style))
        story.append(Paragraph(f"Confidence: {scan.confidence * 100:.1f}%", styles["Normal"]))
        story.append(Spacer(1, 10))
        
        # Heatmap Explanation
        if explanation:
            section_header = ParagraphStyle('SectionHeader', parent=styles['Heading3'], textColor=colors.HexColor('#00AAFF'), spaceAfter=5)
            story.append(Paragraph("AI Heatmap Explanation", section_header))
            story.append(Paragraph(explanation, styles["Normal"]))
            story.append(Spacer(1, 15))
        
        # Probabilities Table
        data = [["Tumor Type", "Probability"]]
        for p_type, prob in scan.probabilities.items():
            data.append([p_type.replace('_', ' ').title(), f"{prob * 100:.1f}%"])
            
        t = Table(data, colWidths=[200, 100])
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#0B1120')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
            ('BACKGROUND', (0, 1), (-1, -1), colors.HexColor('#f3f4f6')),
            ('GRID', (0, 0), (-1, -1), 1, colors.black),
        ]))
        story.append(t)
        story.append(Spacer(1, 20))
        
        # Tumor Info
        tumor_info = TUMOR_DATA.get(pred_value, TUMOR_DATA["no_tumor"])
        if pred_value != "no_tumor":
            story.append(Paragraph("Clinical Information", section_header))
            story.append(Paragraph(f"<b>Causes:</b> {tumor_info['causes']}", styles["Normal"]))
            story.append(Spacer(1, 5))
            story.append(Paragraph(f"<b>Symptoms:</b> {tumor_info['symptoms']}", styles["Normal"]))
            story.append(Spacer(1, 5))
            story.append(Paragraph(f"<b>Risk Factors:</b> {tumor_info['risk_factors']}", styles["Normal"]))
            story.append(Spacer(1, 15))
            
        # Treatment Recommendations
        if recommendations:
            story.append(Paragraph("Treatment Recommendations & Next Steps", section_header))
            # Split recommendations by newlines to handle bullet points
            for line in recommendations.split('\n'):
                if line.strip():
                    story.append(Paragraph(line.strip(), styles["Normal"]))
            story.append(Spacer(1, 20))
        
        import io
        from backend.core.encryption import decrypt_data
        
        orig_path = os.path.join(self.storage_path, os.path.basename(scan.original_image_url))
        heat_path = os.path.join(self.storage_path, os.path.basename(scan.heatmap_image_url))
        
        if os.path.exists(orig_path) and os.path.exists(heat_path):
            try:
                with open(orig_path, 'rb') as f:
                    orig_bytes = decrypt_data(f.read())
                with open(heat_path, 'rb') as f:
                    heat_bytes = decrypt_data(f.read())
                    
                orig_io = io.BytesIO(orig_bytes)
                heat_io = io.BytesIO(heat_bytes)
                
                img_data = [[
                    Image(orig_io, width=200, height=200),
                    Image(heat_io, width=200, height=200)
                ]]
                img_table = Table(img_data)
                story.append(img_table)
                story.append(Spacer(1, 20))
            except Exception as e:
                print(f"Failed to embed images in PDF: {e}")
            
        # Disclaimer
        disclaimer_style = ParagraphStyle(
            'Disclaimer',
            parent=styles['Normal'],
            fontSize=10,
            textColor=colors.gray,
            fontName='Helvetica-Oblique'
        )
        story.append(Paragraph("DISCLAIMER: This result is AI-generated and must be reviewed by a qualified radiologist.", disclaimer_style))
        
        doc.build(story)
        
        return f"/storage/{filename}", report_number

pdf_service = PDFService()
