from fpdf import FPDF
import psycopg2
import sys
import os
from datetime import datetime
import qrcode

# Args from Node.js
claim_id = sys.argv[1]
contributor_name = sys.argv[2]
project_title = sys.argv[3]
amount = sys.argv[4]
goal_amount = sys.argv[5]

class CertificatePDF(FPDF):
    def header(self):
        # Border
        self.set_line_width(1)
        self.rect(10, 10, 190, 277)
        
        # Watermark background (behind all content)
        if os.path.exists("certificate_bg.png"):  
            # x, y = starting position, w=width, h=height
            self.image("certificate_bg.png", x=20, y=30, w=170, h=240)

pdf = CertificatePDF("P", "mm", "A4")
pdf.add_page()

# --- Title ---
pdf.set_font("Times", "B", 30)
pdf.set_text_color(218, 165, 32)  # Gold color
pdf.cell(0, 20, "Certificate of Appreciation", ln=True, align="C")

pdf.ln(10)

# --- Subtitle ---
pdf.set_font("Arial", "I", 16)
pdf.set_text_color(0, 0, 0)
pdf.cell(0, 10, "This certificate is proudly presented to", ln=True, align="C")

pdf.ln(15)

# --- Contributor Name ---
# Contributor Name (Elegant Calligraphy)
# Add Great Vibes font if available
if os.path.exists("GreatVibes-Regular.ttf"):
    pdf.add_font("GreatVibes", "", "GreatVibes-Regular.ttf", uni=True)
    pdf.set_font("GreatVibes", "", 32)  # Larger font for prominence
else:
    pdf.set_font("Times", "B", 26)  # Fallback font

pdf.set_text_color(50, 50, 50)  # Deep blue color for elegance
pdf.cell(0, 15, contributor_name, ln=True, align="C")


pdf.ln(20)

# --- Body Text ---
pdf.set_font("Arial", "", 14)
pdf.multi_cell(
    0, 10,
    f"In recognition of your generous support for the project\n"
    f"\"{project_title}\"\n\n"
    f"Your contribution of INR {amount} towards our goal of INR {goal_amount} "
    f"has made a meaningful impact on the success of this project.",
    align="C"
)

pdf.ln(15)

# --- Closing Line ---
pdf.set_font("Arial", "B", 12)
pdf.multi_cell(0, 8, 
    "We deeply appreciate your commitment and encouragement "
    "in helping us bring this vision to life.",
    align="C"
)

pdf.ln(30)

# --- Signature Section ---
if os.path.exists("signature.png"):  # Add signature image if available
    pdf.image("signature.png", x=80, y=210, w=50)

pdf.set_y(250)
pdf.set_font("Arial", "B", 14)
pdf.cell(0, 10, "CrowdFundX Team", ln=True, align="C")

# --- Date ---
pdf.set_y(-40)
pdf.set_font("Arial", "I", 12)
pdf.cell(0, 10, f"Date: {datetime.today().strftime('%d-%m-%Y')}", align="L")

# --- QR Code with Contributor Details ---
qr_filename = "qrcode.png"
qr = qrcode.QRCode(box_size=4, border=1)

# Encode certificate details inside the QR code
qr_data = (
    "🎖 Certificate of Appreciation 🎖\n\n"
    f"Presented to: {contributor_name}\n"
    f"Project: {project_title}\n"
    f"Contribution: INR {amount} towards a goal of INR {goal_amount}\n\n"
    f"Issued on: {datetime.today().strftime('%d-%m-%Y')}\n"
    "Verified by CrowdFundX - Community Crowdfunding Platform\n\n"
    "Thank you for supporting innovation and making a difference!"
)

qr.add_data(qr_data)
qr.make(fit=True)

img = qr.make_image(fill_color="black", back_color="white")
img.save(qr_filename)

# Place QR code at bottom-right of certificate
if os.path.exists(qr_filename):
    pdf.image(qr_filename, x=170, y=245, w=25)


# --- Save File ---
filename = f"{contributor_name}_certificate.pdf"
pdf.output(filename)

# --- Save to DB ---
with open(filename, "rb") as f:
    pdf_data = f.read()

conn = psycopg2.connect(
    dbname="crowdfundx",
    user="postgres",
    password="Bablu@123",
    host="localhost",
    port="5432"
)
cur = conn.cursor()
cur.execute(
    "UPDATE rewards_claimed SET certificate_pdf=%s, certificate_name=%s WHERE claim_id=%s",
    (psycopg2.Binary(pdf_data), filename, claim_id)
)
conn.commit()
cur.close()
conn.close()

print("Professional Certificate generated & stored for", contributor_name)
