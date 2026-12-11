export class AppError extends Error { constructor(public code:string, public status:number, message:string){ super(message); } }
export function errorBody(code:string,message:string,requestId:string){ return {code,message,requestId}; }
