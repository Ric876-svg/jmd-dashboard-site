const {test}=require('node:test');const assert=require('node:assert/strict');
test('quick expense uses existing month ledger and preserves pay/financial records without mutating original',async()=>{
 const {appendExpense}=await import('../quick-expense.js');
 const existing={selectedMonth:'2027-01',baseCurrency:'JMD',months:{'2027-01':{income:'500.00',expenses:[{name:'Bus',cents:500,category:'Transport'}],limits:{Transport:1000}}},payCycle:{mode:'fortnightly',anchor:'2027-01-01',expectedCents:50000,receipts:[{date:'2027-01-01',cents:50000}]},bills:[{id:'b1',cents:100}]};
 const next=appendExpense(existing,{name:'  Taxi  ',cents:250,category:'Transport',date:'2027-01-31'});
 assert.equal(existing.months['2027-01'].expenses.length,1);assert.equal(next.months['2027-01'].expenses.length,2);
 assert.deepEqual(next.months['2027-01'].expenses[1],{name:'Taxi',cents:250,category:'Transport',date:'2027-01-31'});
 assert.equal(next.months['2027-01'].income,'500.00');assert.deepEqual(next.months['2027-01'].limits,existing.months['2027-01'].limits);assert.deepEqual(next.payCycle,existing.payCycle);assert.deepEqual(next.bills,existing.bills);
 const cross=appendExpense(next,{name:'Dinner',cents:725,category:'Food',date:'2027-02-01'});assert.equal(cross.selectedMonth,'2027-01');assert.deepEqual(cross.months['2027-02'],{income:'',expenses:[{name:'Dinner',cents:725,category:'Food',date:'2027-02-01'}]});
});
test('refuses invalid or overflowing expense before any ledger mutation',async()=>{
 const {appendExpense}=await import('../quick-expense.js');const data={selectedMonth:'2027-01',months:{}},expense={name:'Taxi',cents:100,category:'Transport',date:'2027-01-31'};
 for(const patch of [{date:'2027-02-30'},{name:' '},{cents:0},{cents:0.5},{category:'Unknown'}])assert.throws(()=>appendExpense(data,{...expense,...patch}));
 assert.deepEqual(data.months,{});
 const huge={selectedMonth:'2027-01',months:{'2027-01':{income:'',expenses:[{cents:Number.MAX_SAFE_INTEGER}]}}};assert.throws(()=>appendExpense(huge,expense));
});
