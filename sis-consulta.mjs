export const phone=v=>String(v??'').replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'');
export const mode=e=>e?.modoConsulta==='protegida'?'protegida':'simples';
export const limit=e=>Number.isSafeInteger(Number(e?.limiteReserva))&&Number(e.limiteReserva)>0?Number(e.limiteReserva):Infinity;
export const secret=(size=20)=>Array.from(crypto.getRandomValues(new Uint8Array(size)),v=>v.toString(16).padStart(2,'0')).join('');
export const alias=v=>String(v??'').trim().split(/\s+/)[0].slice(0,60)||'Participante';
export const group=(e,z,code='')=>mode(e)==='simples'?'s_'+phone(z):'p_'+phone(z)+'_'+code;
export const validCode=c=>/^[a-f0-9]{24}$/.test(c);
export const validPhone=z=>/^\d{10,11}$/.test(z);
export const groupPath=(bid,g)=>['consultas_whatsapp','bingo_'+bid,'grupos',g,'cartelas'];
