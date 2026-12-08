import {doc,getDoc,getDocs,collection,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
const SIZE=100, MAX=10317, VERSION=1;
const key=i=>'bloco_'+String(i).padStart(3,'0');
export function validateRows(rows){
 const header=['n',...['b','i','n','g','o'].flatMap(l=>Array.from({length:5},(_,i)=>l+(i+1)))];
 if(!rows.length||header.some((h,i)=>String(rows[0][i]??'').trim().toLowerCase()!==h))throw Error('Cabeçalho incompatível. Use a planilha original N, B1...O5.');
 const result=[], seen=new Set();
 for(const r of rows.slice(1)){
  if(r.every(v=>v===''||v==null))continue;
  const id=Number(r[0]); if(id!==result.length+1||id>MAX)throw Error('Sequência inválida na cartela '+r[0]);
  const nums=r.slice(1,26).map(v=>v===''||v==null?NaN:Number(v));
  if(nums.length!==25||nums.some((v,i)=>!Number.isInteger(v)||v<Math.floor(i/5)*15+1||v>Math.floor(i/5)*15+15)||new Set(nums).size!==25)throw Error('Dezenas inválidas na cartela '+id);
  const signature=[...nums].sort((a,b)=>a-b).join(',');if(seen.has(signature))throw Error('Cartela duplicada: '+id);seen.add(signature);result.push(nums);
 }
 if(!result.length)throw Error('Planilha vazia.');return result;
}
export function setupBanco(db,auth){
 const $=id=>document.getElementById(id),status=t=>$('bank-status').textContent=t;
 const ref=doc(db,'banco_cartelas','manifesto_v1'), block=i=>doc(db,'banco_cartelas',key(i));
 const admin=()=>auth.currentUser?.email==='caubitorres@gmail.com'&&auth.currentUser.emailVerified;
 let busy=false;
 async function run(fn){if(busy||!admin())return;busy=true;const buttons=[...$('sis-bank').querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);try{await fn()}catch(e){status('Erro: '+e.message)}finally{busy=false;buttons.forEach(b=>b.disabled=false)}}
 function meta(s){if(!s.exists())return {total:0,blocos:0};const d=s.data();if(d.versao!==VERSION||!Number.isInteger(d.total)||d.total<1||d.total>MAX||d.blocos!==Math.ceil(d.total/SIZE)||(d.total%SIZE!==0&&d.total!==MAX))throw Error('Manifesto incompatível. Nenhuma alteração efetuada.');return d;}
 async function refresh(){const m=meta(await getDoc(ref));$('bank-total').textContent=m.total.toLocaleString('pt-BR');$('bank-blocks').textContent=m.blocos;status(m.total?'Banco disponível. Os bingos atuais ainda usam o modelo anterior.':'Banco vazio. Importe a planilha original para iniciar.');return m;}
 function checkBlock(s,i,total){if(!s.exists())throw Error('Bloco ausente: '+key(i));const d=s.data(), count=Math.min(SIZE,total-(i-1)*SIZE);if(d.versao!==VERSION||d.inicio!==(i-1)*SIZE+1||d.fim!==d.inicio+count-1||typeof d.dados!=='string')throw Error('Metadados inválidos: '+key(i));const arr=JSON.parse(d.dados);if(!Array.isArray(arr)||arr.length!==count)throw Error('Quantidade inválida: '+key(i));return arr;}
 function validateBank(rows){const h=['N',...['b','i','n','g','o'].flatMap(l=>Array.from({length:5},(_,i)=>l+(i+1)))];return validateRows([h,...rows.map((r,i)=>[i+1,...r])]);}
 async function readBank(){const m=meta(await getDoc(ref));const rows=[];for(let i=1;i<=m.blocos;i++)rows.push(...checkBlock(await getDoc(block(i)),i,m.total));if(rows.length)validateBank(rows);return {m,rows};}
 $('bank-refresh').onclick=()=>run(refresh);
 $('bank-import').onclick=()=>run(async()=>{
 const file=$('bank-file').files[0];if(!file)throw Error('Selecione a planilha original.');
 const wb=window.XLSX.read(await file.arrayBuffer());const rows=validateRows(window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:''}));
 const target=Number($('bank-target').value);if(!Number.isInteger(target)||target<100||target>MAX||target>rows.length||(target%SIZE!==0&&target!==MAX))throw Error('Informe o total desejado em múltiplos de 100 (ou 10.317).');
 const before=meta(await getDoc(ref));if(target<=before.total)throw Error('O total desejado deve ser maior que o atual.');
 if(!confirm(`Ampliar o banco de ${before.total} para ${target} cartelas? As cartelas já cadastradas não serão alteradas.`))return;
 status('Validando e gravando os blocos...');
 await runTransaction(db,async t=>{const m=meta(await t.get(ref));if(m.total!==before.total)throw Error('Banco alterado por outra sessão. Atualize e tente novamente.');const end=Math.ceil(target/SIZE);const snaps=await Promise.all(Array.from({length:end},(_,j)=>t.get(block(j+1))));
 for(let i=1;i<=m.blocos;i++){const existing=checkBlock(snaps[i-1],i,m.total);if(JSON.stringify(existing)!==JSON.stringify(rows.slice((i-1)*SIZE,i*SIZE)))throw Error('A planilha não corresponde ao banco existente: '+key(i));}
 for(let i=m.blocos+1;i<=end;i++){if(snaps[i-1].exists())throw Error('Bloco já existente fora do manifesto: '+key(i));const slice=rows.slice((i-1)*SIZE,Math.min(i*SIZE,target));t.set(block(i),{versao:VERSION,inicio:(i-1)*SIZE+1,fim:(i-1)*SIZE+slice.length,dados:JSON.stringify(slice),criadoEm:serverTimestamp()});}
 t.set(ref,{versao:VERSION,total:target,blocos:end,tamanhoBloco:SIZE,atualizadoEm:serverTimestamp()});});
 await refresh();status('Importação concluída: '+target+' cartelas permanentes.');
 });
 $('bank-check').onclick=()=>run(async()=>{const {m,rows}=await readBank();status(rows.length?`${m.blocos} blocos e ${rows.length} cartelas validados, sem duplicidades.`:'Banco vazio.');});
 function download(name,blob){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 $('bank-backup').onclick=()=>run(async()=>{const {m,rows}=await readBank();if(!rows.length)throw Error('Banco vazio.');download('sis-banco-v1.json',new Blob([JSON.stringify({versao:VERSION,total:m.total,cartelas:rows})],{type:'application/json'}));status('Backup JSON gerado.');});
 $('bank-excel').onclick=()=>run(async()=>{const {rows}=await readBank();if(!rows.length)throw Error('Banco vazio.');const h=['N',...['b','i','n','g','o'].flatMap(l=>Array.from({length:5},(_,i)=>l+(i+1)))];const wb=window.XLSX.utils.book_new();window.XLSX.utils.book_append_sheet(wb,window.XLSX.utils.aoa_to_sheet([h,...rows.map((r,i)=>[i+1,...r])]),'Cartelas');window.XLSX.writeFile(wb,'sis-banco-v1.xlsx');status('Backup Excel gerado.');});
}
