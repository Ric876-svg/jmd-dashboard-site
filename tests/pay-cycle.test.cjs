const {test}=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const P=require('../pay-cycle.js');
test('true 14-day periods before anchor, across months and leap year',()=>{
  a.deepEqual(P.paydays('2027-01-01','2027-01'),['2027-01-01','2027-01-15','2027-01-29']);
  a.equal(P.start('2027-01-01','2026-12-31'),'2026-12-18');
  a.equal(P.start('2027-01-01','2027-02-11'),'2027-01-29');
  a.equal(P.start('2027-01-01','2027-02-12'),'2027-02-12');
  a.equal(P.add('2028-02-25',14),'2028-03-10');
  a.equal(P.monthEnd('2028-02'),'2028-03-01');
});
const sample={selectedMonth:'2027-01',baseCurrency:'JMD',months:{'2027-01':{income:'100.00',expenses:[{name:'Taxi',category:'Transport',cents:200,date:'2027-01-30'},{name:'Legacy',category:'Other',cents:500}]},'2027-02':{income:'',expenses:[{name:'Food',category:'Food',cents:300,date:'2027-02-11'},{name:'Next cycle',category:'Other',cents:400,date:'2027-02-12'}]}},payCycle:{mode:'fortnightly',anchor:'2027-01-01',expectedCents:10000,receipts:[{date:'2027-01-29',cents:10000}]}};
test('cross-month cycle includes only dated expenses; legacy monthly totals intact',()=>{
  a.equal(P.sum(P.periodRows(sample,'2027-01-29').map(r=>r.expense)),500);
  a.equal(P.sum(P.monthRows(sample,'2027-01')),700);
  a.equal(P.sum(P.monthRows(sample,'2027-02')),700);
  a.equal(P.sum(P.receiptsBetween(sample.payCycle,'2027-01-29','2027-02-12')),10000);
});
test('schedule rejects invalid days, duplicate receipt dates, negative amounts',()=>{
  a.equal(P.validConfig(sample.payCycle),true);
  a.equal(P.validConfig({...sample.payCycle,anchor:'2027-02-30'}),false);
  a.equal(P.validConfig({...sample.payCycle,receipts:[...sample.payCycle.receipts,...sample.payCycle.receipts]}),false);
  a.equal(P.validConfig({...sample.payCycle,expectedCents:-1}),false);
});
test('regular and encrypted backup validators keep receipt and date data intact',async()=>{
  const source=fs.readFileSync(require('node:path').join(__dirname,'../budget-backup.js'),'utf8');
  const base=source.slice(source.indexOf('const monthPattern'),source.indexOf("downloadBackup.addEventListener"));
  const secure=source.slice(source.indexOf('const transferApp'),source.indexOf('function downloadTransfer'));
  const context=vm.createContext({window:{BudgetCurrency:{isSupported:c=>c==='JMD'},BudgetPayCycle:P},crypto:globalThis.crypto,TextEncoder,TextDecoder,btoa,atob,Uint8Array});
  vm.runInContext(base+secure+';globalThis.api={isValidBudget,isValidTransferData,encryptTransfer,decryptTransfer}',context);
  const api=context.api;
  a.equal(api.isValidBudget(sample),true);a.equal(api.isValidTransferData(sample),true);
  const malformed=structuredClone(sample);malformed.months['2027-01'].expenses[0].date='2027-02-01';
  a.equal(api.isValidBudget(malformed),false);
  const duplicate=structuredClone(sample);duplicate.payCycle.receipts.push(duplicate.payCycle.receipts[0]);a.equal(api.isValidTransferData(duplicate),false);
  const password='test only passphrase 123';const encrypted=await api.encryptTransfer(sample,password);const restored=await api.decryptTransfer(encrypted,password);
  a.deepEqual(JSON.parse(JSON.stringify(restored)),sample);
  await a.rejects(api.decryptTransfer(encrypted,'wrong passphrase 123'));
});
