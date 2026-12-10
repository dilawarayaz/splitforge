export interface Person { id: string; name: string; color: string; }
export interface Expense {
  id: string; title: string; amount: number; paidBy: string;
  category: string; date: string;
  shares: Record<string, number>; // personId -> share weight (>0 means included)
}
export interface Balance { person: Person; paid: number; owed: number; net: number; }
export interface Settlement { from: Person; to: Person; amount: number; }

export const COLORS = ["#059669","#2563eb","#d97706","#db2777","#7c3aed","#0891b2","#dc2626","#65a30d","#9333ea","#0f766e"];
export const CATEGORIES = ["Food & Drink","Travel","Stay","Transport","Shopping","Entertainment","Utilities","Other"];
export const CURRENCIES: Record<string,{symbol:string;label:string}> = {
  USD:{symbol:"$",label:"US Dollar"}, EUR:{symbol:"€",label:"Euro"}, GBP:{symbol:"£",label:"British Pound"},
  PKR:{symbol:"Rs ",label:"Pakistani Rupee"}, INR:{symbol:"₹",label:"Indian Rupee"}, AED:{symbol:"د.إ ",label:"UAE Dirham"},
  CAD:{symbol:"$",label:"Canadian Dollar"}, AUD:{symbol:"$",label:"Australian Dollar"},
};

export function uid(): string { return Math.random().toString(36).slice(2,9) + Date.now().toString(36); }
export function round2(n:number):number{ return Math.round((n+Number.EPSILON)*100)/100; }
export function fmt(n:number, currency="USD"):string{
  const sym = CURRENCIES[currency]?.symbol ?? "$";
  const sign = n < 0 ? "-" : "";
  return `${sign}${sym}${Math.abs(n).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}`;
}

/** How much each participant owes for one expense, penny-accurate (largest remainder). */
export function expenseShares(e: Expense): Record<string, number> {
  const entries = Object.entries(e.shares).filter(([,w]) => w > 0);
  const totalWeight = entries.reduce((s,[,w]) => s + w, 0);
  const result: Record<string, number> = {};
  if (!entries.length || totalWeight <= 0 || e.amount <= 0) return result;
  const totalCents = Math.round(e.amount * 100);
  const raw = entries.map(([id,w]) => ({ id, exact: (totalCents * w) / totalWeight }));
  let assigned = 0;
  for (const r of raw) { const c = Math.floor(r.exact); result[r.id] = c; assigned += c; }
  let remainder = totalCents - assigned;
  const byFrac = [...raw].sort((a,b) => (b.exact - Math.floor(b.exact)) - (a.exact - Math.floor(a.exact)));
  for (const r of byFrac) { if (remainder <= 0) break; result[r.id] += 1; remainder -= 1; }
  for (const id of Object.keys(result)) result[id] = result[id] / 100;
  return result;
}

export function computeBalances(people: Person[], expenses: Expense[]): Balance[] {
  const map = new Map<string, Balance>();
  for (const p of people) map.set(p.id, { person:p, paid:0, owed:0, net:0 });
  for (const e of expenses) {
    const payer = map.get(e.paidBy);
    if (payer) payer.paid = round2(payer.paid + e.amount);
    const shares = expenseShares(e);
    for (const [id, amt] of Object.entries(shares)) {
      const b = map.get(id);
      if (b) b.owed = round2(b.owed + amt);
    }
  }
  for (const b of map.values()) b.net = round2(b.paid - b.owed);
  return [...map.values()];
}

/** Greedy minimum-transaction settle-up: biggest debtor pays biggest creditor. */
export function settleUp(balances: Balance[]): Settlement[] {
  const debtors = balances.filter(b => b.net < -0.004).map(b => ({ person:b.person, amt:-b.net })).sort((a,b)=>b.amt-a.amt);
  const creditors = balances.filter(b => b.net > 0.004).map(b => ({ person:b.person, amt:b.net })).sort((a,b)=>b.amt-a.amt);
  const out: Settlement[] = [];
  let i=0, j=0;
  while (i < debtors.length && j < creditors.length) {
    const pay = round2(Math.min(debtors[i].amt, creditors[j].amt));
    if (pay > 0) out.push({ from: debtors[i].person, to: creditors[j].person, amount: pay });
    debtors[i].amt = round2(debtors[i].amt - pay);
    creditors[j].amt = round2(creditors[j].amt - pay);
    if (debtors[i].amt <= 0.004) i++;
    if (creditors[j].amt <= 0.004) j++;
  }
  return out;
}

export function categoryTotals(expenses: Expense[]): {category:string; total:number; pct:number}[] {
  const total = expenses.reduce((s,e)=>s+e.amount,0);
  const map = new Map<string,number>();
  for (const e of expenses) map.set(e.category, round2((map.get(e.category)??0)+e.amount));
  return [...map.entries()].map(([category,t])=>({category,total:t,pct: total? Math.round(t/total*100):0}))
    .sort((a,b)=>b.total-a.total);
}

export function summaryText(people:Person[], expenses:Expense[], currency:string):string{
  const balances = computeBalances(people, expenses);
  const settlements = settleUp(balances);
  const total = expenses.reduce((s,e)=>s+e.amount,0);
  const lines = [
    `SplitForge — group expense summary`,
    `Total spent: ${fmt(total,currency)} across ${expenses.length} expense(s), ${people.length} people`,
    ``, `Balances:`,
    ...balances.map(b=>`• ${b.person.name}: paid ${fmt(b.paid,currency)}, share ${fmt(b.owed,currency)} → ${b.net>0.004?`gets back ${fmt(b.net,currency)}`:b.net<-0.004?`owes ${fmt(-b.net,currency)}`:"all settled"}`),
    ``, settlements.length ? `Settle up (${settlements.length} payment${settlements.length>1?"s":""}):` : `Everyone is settled — no payments needed.`,
    ...settlements.map(s=>`• ${s.from.name} pays ${s.to.name} ${fmt(s.amount,currency)}`),
  ];
  return lines.join("\n");
}

export function demoData(): {people:Person[]; expenses:Expense[]} {
  const people: Person[] = ["Ayesha","Bilal","Chen","Dana"].map((name,i)=>({id:`p${i+1}`,name,color:COLORS[i]}));
  const all = Object.fromEntries(people.map(p=>[p.id,1]));
  const today = new Date(); const d=(off:number)=>{const x=new Date(today);x.setDate(x.getDate()-off);return x.toISOString().slice(0,10);};
  const expenses: Expense[] = [
    {id:uid(),title:"Beach house (2 nights)",amount:480,paidBy:"p1",category:"Stay",date:d(3),shares:{...all}},
    {id:uid(),title:"Groceries & BBQ",amount:132.40,paidBy:"p2",category:"Food & Drink",date:d(2),shares:{...all}},
    {id:uid(),title:"Boat rental",amount:210,paidBy:"p3",category:"Entertainment",date:d(2),shares:{p1:1,p2:1,p3:1}}, // Dana skipped
    {id:uid(),title:"Fuel for the drive",amount:86.75,paidBy:"p4",category:"Transport",date:d(1),shares:{...all}},
    {id:uid(),title:"Dinner — Dana had 2 shares (guest)",amount:164,paidBy:"p2",category:"Food & Drink",date:d(0),shares:{p1:1,p2:1,p3:1,p4:2}},
  ];
  return {people, expenses};
}
