function esc(s:string){ return s.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)').replace(/[^\x20-\x7E]/g,'?'); }
export function buildDisputePackPdf(lines: string[]): Buffer {
  const contentLines = lines.map((l,i)=>`BT /F1 11 Tf 40 ${760-i*16} Td (${esc(l)}) Tj ET`).join('\n');
  const stream = contentLines;
  const objects: string[] = [];
  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>');
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  objects.push(`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`);
  let pdf='%PDF-1.4\n'; const offsets:number[]=[];
  objects.forEach((o,i)=>{ offsets[i]=Buffer.byteLength(pdf); pdf+=`${i+1} 0 obj\n${o}\nendobj\n`; });
  const xref=Buffer.byteLength(pdf); pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;
  offsets.forEach(off=>{ pdf+=`${String(off).padStart(10,'0')} 00000 n \n`; });
  pdf+=`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}
