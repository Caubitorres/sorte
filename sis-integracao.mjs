import {doc,getDocFromServer} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import {criarLeitor,intervalo} from './sis-cartelas.mjs';
const readers=new WeakMap();
export function bancoRef(b){return b?.bancoCartelas?.versao===1?b.bancoCartelas:null;}
export async function bases(db,b,id){const r=bancoRef(b);if(!r)return null;intervalo(r.inicio,r.fim,r.totalBanco);if(!readers.has(db))readers.set(db,criarLeitor(async k=>{const s=await getDocFromServer(doc(db,'banco_cartelas',k));if(!s.exists())throw Error('Bloco ausente: '+k);return s.data()}));return (await readers.get(db).carregar(r.inicio,r.fim,r.totalBanco,true)).map(c=>({...c,bingoId:id,key:`bingo_${id}_cartela_${c.n}`}));}
export function combinar(base,rows){if(!base)return rows;const m=new Map();for(const c of rows){const n=Number(c.n);if(!Number.isSafeInteger(n)||n<1||n>base.length||m.has(n))throw Error('Registro de ocupação inválido: '+n);m.set(n,c);}return base.map(c=>({...c,...m.get(c.n),n:c.n,nBanco:c.nBanco,bingoId:c.bingoId,key:c.key,b:c.b,i:c.i,n_col:c.n_col,g:c.g,o:c.o}));}
