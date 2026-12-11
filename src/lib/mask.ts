export function maskPhone(phone: string): string { const d=phone.replace(/\D/g,''); if(d.length<4) return '***'; return `***${d.slice(-2)}`; }
export function constantTimeEqual(a: string, b: string): boolean { if(a.length!==b.length) return false; let diff=0; for(let i=0;i<a.length;i++) diff|=a.charCodeAt(i)^b.charCodeAt(i); return diff===0; }
