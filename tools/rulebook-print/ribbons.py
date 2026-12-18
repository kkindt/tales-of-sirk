"""Stamp the STOP ribbons on the print rulebook (2026-12-17).
Finds the page where each "Tier N:" page starts and puts a corner ribbon on the bottom right of the page before it:
"STOP! Flip the page once you reach Tier N". Run: python3 ribbons.py rulebook-raw.pdf "Tales of Sirk Rulebook.pdf"
"""
import io, re, subprocess, sys
from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor

src, dst = sys.argv[1], sys.argv[2]
reader = PdfReader(src)
n = len(reader.pages)
starts = {}
for i in range(n):
    t = subprocess.run(['pdftotext', '-f', str(i + 1), '-l', str(i + 1), '-layout', src, '-'], capture_output=True, text=True).stdout
    m = re.search(r'TIER (\d): ', t.upper())
    if m and 'READ THIS PAGE NOW' in t.upper():
        starts[int(m.group(1))] = i

def ribbon(w, h, tier):
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=(w, h))
    c.saveState()
    c.translate(w, 0)            # bottom right corner
    c.rotate(45)
    band, d = 58, 124            # band height, distance of its centre line from the corner
    c.setFillColor(HexColor('#b3352a'))
    c.rect(-400, d - band / 2, 800, band, stroke=0, fill=1)
    c.setFillColor(HexColor('#e2b64a'))
    c.rect(-400, d - band / 2 + 3, 800, 2, stroke=0, fill=1)
    c.rect(-400, d + band / 2 - 5, 800, 2, stroke=0, fill=1)
    c.setFillColor(HexColor('#ffffff'))
    c.setFont('Helvetica-Bold', 16)
    c.drawCentredString(0, d + 3, 'STOP! Flip the page')
    c.setFont('Helvetica-Bold', 11)
    c.drawCentredString(0, d - 13, 'once you reach Tier %d' % tier)
    c.restoreState()
    c.save()
    buf.seek(0)
    return PdfReader(buf).pages[0]

w = PdfWriter()
for i, page in enumerate(reader.pages):
    for tier, s in starts.items():
        if i == s - 1:
            pw, ph = float(page.mediabox.width), float(page.mediabox.height)
            page.merge_page(ribbon(pw, ph, tier))
    w.add_page(page)
with open(dst, 'wb') as f:
    w.write(f)
print('pages', n, 'tier pages', {k: v + 1 for k, v in sorted(starts.items())})
