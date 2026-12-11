export function paginate<T>(items:T[], limit:number, cursor?:string): {items:T[]; nextCursor:string|null} {
  const start = cursor ? parseInt(Buffer.from(cursor,'base64').toString('utf8'),10) : 0;
  const safeStart = Number.isFinite(start)&&start>=0?start:0;
  const page=items.slice(safeStart, safeStart+limit);
  const next = safeStart+limit < items.length ? Buffer.from(String(safeStart+limit)).toString('base64') : null;
  return {items:page, nextCursor:next};
}
