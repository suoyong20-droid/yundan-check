'use strict';
// All currency values are integer fen, weights are integer grams.
const PRO = false;
const billCols=['运单号','计费重量kg','账单金额元','附加费元','目的省','参考计费重量kg'];
const rateCols=['目的省','首重kg','首费元','续重kg','续费元'];
const sample=[
billCols,
['YT001801','1.2','6.50','0','浙江'],
['YT001802','0.8','3.50','0','上海'],
['YT001803','2.001','6.50','0','江苏'],
['YT001804','1','3.50','0','上海'],
['YT001804','1','3.50','0','上海'],
['YT001806','1.5','4.00','0','浙江'],
['YT001807','0.501','4.50','1','江苏'],
['YT001808','2','','0','上海'],
['YT001809','3','8.00','0','浙江'],
['YT001810','1','3.50','0','浙江']];
const base=['','1','3.5','1','1.5'];
const tidy=v=>String(v??'').trim();
const label=v=>tidy(v).toLowerCase().replace(/[\s()（）_\/]/g,'');
const area=v=>tidy(v).replace(/(省|市)$/u,'');
const ok=(v,msg)=>{if(!v)throw new Error(msg)};
const cash=f=>f==null?'':(f/100).toFixed(2);
function scaled(v,d){
 const x=tidy(v);
 if(!/^\d{1,7}(?:\.\d+)?$/.test(x))return null;
 const [n,p='']=x.split('.');
 if(/[1-9]/.test(p.slice(d)))return null;
 return Number(n+p.slice(0,d).padEnd(d,'0'));
}
function csv(buf){
 let s;
 try{s=new TextDecoder('utf-8',{fatal:true}).decode(buf)}
 catch{s=new TextDecoder('gb18030',{fatal:true}).decode(buf)}
 ok(!s.includes('\u0000'),'请另存为 UTF-8 CSV');
 s=s.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 const sep=s.split('\n',1)[0].includes('\t')?'\t':',';
 let row=[],out=[],v='',q=false,closing=false;
 for(let i=0;i<=s.length;i++){
  const c=s[i]??'\n';
  if(q){
   if(c==='"'){if(s[i+1]==='"'){v+='"';i++}else{q=false;closing=true}}
   else v+=c;
  }else if(c===sep||c==='\n'){
   row.push(v);v='';closing=false;ok(row.length<=100,'请精简至 100 列内');
   if(c==='\n'){out.push(row);row=[];ok(out.length<=50002,'请分批，每批最多 5 万条')}
  }else if(c==='"'&&!v&&!closing){q=true}
  else{ok(!closing&&c!=='"','CSV 引号不匹配，请检查源文件');v+=c}
 }
 ok(!q,'CSV 引号未闭合'); return out;
}
function read(rows,rates=false){
 const h=rows[0]?.map(label)||[];
 const fields=rates?rateCols:billCols;
 const aliases=rates?[['省份','省','目的省份'],[],['首重费元','首重价格元'],[],['续重费元','续重价格元']]:
 [['单号','快递单号','物流单号','运单编号','waybill'],['重量kg','计费重量公斤','计费重量千克','weightkg'],['实收运费元','实收元','实付运费元','运费元','应付金额元','账单金额','paidcny'],['附加费','附加费用元'],['省份','目的省份','收件省'],['参考重量kg']];
 const ids=fields.map((n,i)=>{
  const names=[label(n),...aliases[i]],m=[];
  h.forEach((v,j)=>{if(names.includes(v))m.push(j)});
  ok(m.length<=1,'存在重复列，请只保留一个「'+n+'」');
  if(rates||i<3)ok(m.length,'首行缺少「'+n+'」列，请按模板标明单位');
  return m[0]??-1;
 });
 const items=[];
 rows.forEach((row,j)=>{
  if(j===0||!row.some(tidy))return;
  ok(row.length<=h.length||!row.slice(h.length).some(tidy),'第 '+(j+1)+' 行超出表头，请核对分隔符');
  items.push({line:j+1,data:ids.map(i=>tidy(row[i]))});
 });
 ok(items.length&&items.length<=50000,'请提供 1 至 50000 行明细');
 return items;
}
function rate(values){
 const [region,w,p,step,fee]=values;
 const a=scaled(w,3),b=scaled(p,2),c=scaled(step,3),d=scaled(fee,2);
 ok(a>0&&c>0&&b!==null&&d!==null,'重量须大于零，最多三位小数。金额须非负，最多两位小数');
 return {a,b,c,d,region};
}
function audit(rows,rule=rate(base)){
 const items=read(rows),freq=new Map(),multi=rule instanceof Map;
 ok(PRO||!multi,'该版本支持单一费率');
 for(const {data:[id]} of items)if(id)freq.set(id,(freq.get(id)||0)+1);
 const totals={high:0,low:0,check:0,same:0,plus:0,minus:0,valid:0};
 const list=items.map(({line,data:[id,kg,amount,surcharge,region,reference]})=>{
  const x=scaled(kg,3),cost=scaled(amount,2),add=scaled(surcharge||'0',2);
  const r=multi?rule.get(area(region)):rule;
  const issues=[];
  if(!id)issues.push('缺单号');
  if(id&&(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(id)||/^\d+e[+-]?\d+$/i.test(id)))issues.push('单号格式异常');
  if(freq.get(id)>1)issues.push('单号重复');
  if(!x)issues.push('重量异常');
  if(reference&&!(scaled(reference,3)>0))issues.push('参考重量异常');
  else if(reference&&x&&scaled(reference,3)!==x)issues.push('重量不符，参考 '+reference+' kg');
  if(cost==null)issues.push('账单金额异常');
  if(add==null)issues.push('附加费异常');
  if(!r)issues.push('未匹配省份');
  let due=null,delta=null,steps=null,status='check',note=issues.join('、');
  if(!issues.length){
   steps=Math.ceil(Math.max(x-r.a,0)/r.c);
   due=r.b+steps*r.d+add;
   if(!Number.isSafeInteger(due)||due>999999999){due=null;note='核算金额超限'}
   else{
    delta=cost-due;status=delta===0?'same':delta>0?'high':'low';
    note=cash(r.b)+' + '+steps+' × '+cash(r.d)+' + '+cash(add);
    totals.valid++;totals.plus+=Math.max(0,delta);totals.minus+=Math.max(0,-delta);
   }
  }
  totals[status]++;
  return {line,id,kg,amount,surcharge,region,cost,due,delta,status,note};
 });
 return {totals,list};
}
const statuses={high:'账单偏高',low:'账单偏低',check:'待核实',same:'一致'};
function table(list){
 return [['源行','运单号','目的省','计费重量kg','附加费元','账单金额元','核算金额元','差额元','状态','核算式或原因'],...list.map(v=>[v.line,v.id,v.region,v.kg,v.surcharge||'0',v.cost==null?v.amount:v.cost/100,v.due==null?'':v.due/100,v.delta==null?'':v.delta/100,statuses[v.status],v.note])];
}
function toCSV(rows){
 return '\uFEFF'+rows.map(r=>r.map(x=>{
  const s=String(x);
  return '"'+((typeof x==='string'&&/^[\s\u0000-\u0020]*[=+\-@＝＋－＠]/u.test(s)?"'":"")+s).replace(/"/g,'""')+'"';
 }).join(',')).join('\r\n')+'\r\n';
}
if(typeof module!=='undefined'&&module.exports){
 module.exports={sample,rate,read,audit,table,csv,toCSV,scaled};
 if(require.main===module){
  try{
   const fs=require('node:fs');
   const [input,out,...config]=process.argv.slice(2);
   ok(input&&out&&/\.csv$/i.test(out)&&(config.length===4),'node check.cjs 账单.csv 新结果.csv 首重kg 首费元 续重kg 续费元');
   const load=p=>{ok(/\.csv$/i.test(p)&&fs.statSync(p).size<=12*1024*1024,'仅支持 12MB 内的 CSV');return csv(fs.readFileSync(p))};
   const rule=rate(['',...config]);
   const {totals,list}=audit(load(input),rule);
   fs.writeFileSync(out,toCSV(table(list)),{flag:'wx'});
   console.log(JSON.stringify({记录:list.length,可核算:totals.valid,偏高笔数:totals.high,偏高元:cash(totals.plus),偏低笔数:totals.low,偏低元:cash(totals.minus),待核实:totals.check,一致:totals.same}));
  }catch(e){console.error(e.message);process.exitCode=1}
 }
}
