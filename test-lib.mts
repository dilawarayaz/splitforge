import { demoData, computeBalances, settleUp, expenseShares, summaryText } from "./lib/split.ts";
const { people, expenses } = demoData();
const balances = computeBalances(people, expenses);
const total = expenses.reduce((s,e)=>s+e.amount,0);
console.log("total", total.toFixed(2));
for (const b of balances) console.log(b.person.name, "paid", b.paid, "owed", b.owed, "net", b.net);
const netSum = balances.reduce((s,b)=>s+b.net,0);
console.log("net sum (must be 0):", netSum);
const owedSum = balances.reduce((s,b)=>s+b.owed,0);
console.log("owed sum == total:", Math.abs(owedSum-total) < 0.01, owedSum);
const s = settleUp(balances);
console.log("settlements", s.map(x=>`${x.from.name} -> ${x.to.name} ${x.amount}`).join(" | "));
// verify settlements zero everyone out
const net = new Map(balances.map(b=>[b.person.id,b.net]));
for (const x of s) { net.set(x.from.id,(net.get(x.from.id)??0)+x.amount); net.set(x.to.id,(net.get(x.to.id)??0)-x.amount); }
console.log("after settle all ~0:", [...net.values()].every(v=>Math.abs(v)<0.01));
// penny split: 10 / 3
const sh = expenseShares({id:"x",title:"t",amount:10,paidBy:"a",category:"Other",date:"2026-01-01",shares:{a:1,b:1,c:1}});
console.log("10/3 shares", sh, "sum", Object.values(sh).reduce((a,b)=>a+b,0));
// weighted: 100 with 1:3
const sh2 = expenseShares({id:"x",title:"t",amount:100,paidBy:"a",category:"Other",date:"2026-01-01",shares:{a:1,b:3}});
console.log("weighted 1:3", sh2);
console.log(summaryText(people,expenses,"USD"));
if (Math.abs(netSum)>0.01) process.exit(1);
