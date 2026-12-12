'use strict';
const assert = require('node:assert/strict');
const {sample,rate,audit,csv,toCSV,table}=require('../scripts/check.cjs');
const r=rate(['','1','3.50','0.5','1.25']);
const demo=audit(sample);
assert.deepEqual(demo.totals,{high:2,low:1,check:3,same:4,plus:300,minus:100,valid:7});
const input=[sample[0],['001','1',3.50],['002','1.001','4.75'],['003','1.500','4.75'],
 ['004','1.501','6.00'],['005','0.200',4,0.5],['UNKNOWN','-1','9.9'],
 ['W1','0.3','3.5','','','0.301'],['W2',0.5,3.5],['W2',0.5,20],['=1+2',3,99]];
const got=audit(csv(Buffer.from(toCSV(input))),r);
assert.deepEqual(got.list.map(x=>x.due),[350,475,475,600,400,null,null,null,null,null]);
assert.equal(got.totals.plus,0);
assert.equal(got.totals.valid,5);
assert.equal(got.list[0].id,'001');
assert.throws(()=>rate(['',0,0,1,0]));
assert.throws(()=>audit([['运单号','重量g','账单金额元'],['Q',300,3]],r));
assert.throws(()=>csv(Buffer.from('"unfinished')));
assert.equal(toCSV([['=1+1']]).includes("'=1+1"),true);
assert.equal(table(got.list)[2][0],3);
for(let g=1;g<=10000;g++){
 const cents=350+Math.floor((Math.max(0,g-1000)+499)/500)*125;
 const {list}=audit([sample[0],['Z',String(g/1000),String(cents/100)]],r);
 assert.equal(list[0].delta,0,'grams '+g);
}
console.log('PASS: example, input checks and 10,000 weight boundaries');
