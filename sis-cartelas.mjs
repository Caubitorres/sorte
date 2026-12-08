// Banco permanente v1: blocos imutáveis de 100 cartelas.
export function intervalo(inicio,fim,total){
 if(![inicio,fim,total].every(Number.isSafeInteger)||inicio<1||fim<inicio||fim>total)throw Error('Intervalo inválido.');
 return {inicio,fim,total:fim-inicio+1,blocos:Array.from({length:Math.floor((fim-1)/100)-Math.floor((inicio-1)/100)+1},(_,i)=>Math.floor((inicio-1)/100)+1+i)};
}
export const chaveBloco=i=>'bloco_'+String(i).padStart(3,'0');
export function validarBloco(d,i,total){
 const inicio=(i-1)*100+1,fim=Math.min(i*100,total);
 if(!d||d.versao!==1||d.inicio!==inicio||d.fim!==fim||typeof d.dados!=='string')throw Error('Metadados inválidos: '+chaveBloco(i));
 const rows=JSON.parse(d.dados);
 if(!Array.isArray(rows)||rows.length!==fim-inicio+1||rows.some(r=>!Array.isArray(r)||r.length!==25||new Set(r).size!==25||r.some((x,j)=>!Number.isInteger(x)||x<Math.floor(j/5)*15+1||x>Math.floor(j/5)*15+15)))throw Error('Dezenas inválidas: '+chaveBloco(i));
 return rows;
}
export function criarLeitor(buscar){
 const cache=new Map();
 async function carregar(inicio,fim,total,renumerar=true){
  const range=intervalo(inicio,fim,total);
  const blocos=await Promise.all(range.blocos.map(async i=>{
   const key=i+':'+Math.min(i*100,total);
   if(!cache.has(key))cache.set(key,Promise.resolve().then(()=>buscar(chaveBloco(i))).then(d=>validarBloco(d,i,total)).catch(e=>{cache.delete(key);throw e}));
   return cache.get(key);
  }));
  return Array.from({length:range.total},(_,j)=>{
   const original=inicio+j,i=Math.floor((original-1)/100)-range.blocos[0]+1,nums=blocos[i][(original-1)%100];
   return {n:renumerar?j+1:original,nBanco:original,b:nums.slice(0,5),i:nums.slice(5,10),n_col:nums.slice(10,15),g:nums.slice(15,20),o:nums.slice(20,25),status:'livre'};
  });
 }
 return {carregar,limpar:()=>cache.clear()};
}
