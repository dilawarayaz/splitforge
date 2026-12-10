"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Person, Expense, COLORS, CATEGORIES, CURRENCIES, uid, fmt,
  computeBalances, settleUp, categoryTotals, summaryText, demoData, expenseShares,
} from "../lib/split";

const LS_KEY = "splitforge-v1";

function Avatar({ person, size = 36 }: { person: Person; size?: number }) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ width: size, height: size, background: person.color, fontSize: size * 0.42 }}>
      {person.name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

export default function Home() {
  const [people, setPeople] = useState<Person[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [currency, setCurrency] = useState("USD");
  const [loaded, setLoaded] = useState(false);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // expense form
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [paidBy, setPaidBy] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [shares, setShares] = useState<Record<string, number>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        setPeople(s.people ?? []); setExpenses(s.expenses ?? []); setCurrency(s.currency ?? "USD");
      } else {
        const d = demoData(); setPeople(d.people); setExpenses(d.expenses);
      }
    } catch { const d = demoData(); setPeople(d.people); setExpenses(d.expenses); }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(LS_KEY, JSON.stringify({ people, expenses, currency }));
  }, [people, expenses, currency, loaded]);

  // keep form defaults in sync with people
  useEffect(() => {
    if (people.length && !people.find(p => p.id === paidBy)) setPaidBy(people[0].id);
    setShares(prev => {
      const next: Record<string, number> = {};
      for (const p of people) next[p.id] = prev[p.id] ?? 1;
      return next;
    });
  }, [people]); // eslint-disable-line react-hooks/exhaustive-deps

  const balances = useMemo(() => computeBalances(people, expenses), [people, expenses]);
  const settlements = useMemo(() => settleUp(balances), [balances]);
  const cats = useMemo(() => categoryTotals(expenses), [expenses]);
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const maxAbsNet = Math.max(1, ...balances.map(b => Math.abs(b.net)));
  const sortedExpenses = [...expenses].sort((a, b) => b.date.localeCompare(a.date));

  function addPerson() {
    const name = newName.trim();
    if (!name) return setError("Type a name first.");
    if (people.some(p => p.name.toLowerCase() === name.toLowerCase())) return setError(`${name} is already in the group.`);
    if (people.length >= 20) return setError("Maximum 20 people per group.");
    setPeople([...people, { id: uid(), name, color: COLORS[people.length % COLORS.length] }]);
    setNewName(""); setError("");
  }

  function removePerson(id: string) {
    if (expenses.some(e => e.paidBy === id || (e.shares[id] ?? 0) > 0))
      return setError("This person is part of existing expenses — delete those expenses first.");
    setPeople(people.filter(p => p.id !== id)); setError("");
  }

  function resetForm() {
    setTitle(""); setAmount(""); setCategory(CATEGORIES[0]);
    setDate(new Date().toISOString().slice(0, 10));
    setShares(Object.fromEntries(people.map(p => [p.id, 1])));
    setEditingId(null);
  }

  function submitExpense() {
    const amt = parseFloat(amount);
    if (!title.trim()) return setError("Give the expense a title, e.g. “Dinner”.");
    if (!amt || amt <= 0) return setError("Enter an amount greater than 0.");
    if (!paidBy) return setError("Choose who paid.");
    const active = Object.fromEntries(Object.entries(shares).filter(([, w]) => w > 0));
    if (!Object.keys(active).length) return setError("Pick at least one person to split with (share above 0).");
    const exp: Expense = { id: editingId ?? uid(), title: title.trim(), amount: Math.round(amt * 100) / 100, paidBy, category, date, shares: active };
    setExpenses(editingId ? expenses.map(e => e.id === editingId ? exp : e) : [exp, ...expenses]);
    setError(""); resetForm();
  }

  function editExpense(e: Expense) {
    setEditingId(e.id); setTitle(e.title); setAmount(String(e.amount)); setPaidBy(e.paidBy);
    setCategory(e.category); setDate(e.date);
    setShares(Object.fromEntries(people.map(p => [p.id, e.shares[p.id] ?? 0])));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function copySummary() {
    try { await navigator.clipboard.writeText(summaryText(people, expenses, currency)); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { setError("Copy failed — your browser blocked clipboard access."); }
  }

  function download(name: string, text: string, type = "text/plain") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
    URL.revokeObjectURL(a.href);
  }

  function downloadCsv() {
    const rows = [["Title","Amount","Paid by","Category","Date","Split between"]];
    for (const e of sortedExpenses) {
      const payer = people.find(p => p.id === e.paidBy)?.name ?? "";
      const between = Object.entries(expenseShares(e)).map(([id, amt]) =>
        `${people.find(p => p.id === id)?.name ?? id}: ${amt.toFixed(2)}`).join("; ");
      rows.push([e.title, e.amount.toFixed(2), payer, e.category, e.date, between]);
    }
    download("splitforge-expenses.csv", rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n"), "text/csv");
  }

  const inputCls = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";
  const cardCls = "rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200";

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16">
      {/* Header */}
      <header className="mt-6 overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-500 p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">SplitForge</h1>
            <p className="mt-2 max-w-xl text-emerald-50">
              Split group expenses fairly — and settle up in the <strong>fewest possible payments</strong>.
              Trips, flatmates, dinners, office lunches: add who paid, we do the maths.
            </p>
          </div>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-emerald-100">Currency</span>
            <select value={currency} onChange={e => setCurrency(e.target.value)}
              className="rounded-lg bg-white px-3 py-2 font-semibold text-slate-800 outline-none">
              {Object.entries(CURRENCIES).map(([code, c]) => <option key={code} value={code}>{code} — {c.label}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Total spent", fmt(total, currency)],
            ["People", String(people.length)],
            ["Expenses", String(expenses.length)],
            ["Payments to settle", String(settlements.length)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-white/15 p-3 backdrop-blur">
              <div className="text-xs uppercase tracking-wide text-emerald-100">{label}</div>
              <div className="mt-1 text-xl font-bold">{value}</div>
            </div>
          ))}
        </div>
      </header>

      {error && <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 ring-1 ring-red-200">{error}</div>}

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        {/* Left: people + add expense */}
        <div className="space-y-6 lg:col-span-2">
          <section className={cardCls}>
            <h2 className="text-lg font-bold">👥 Your group</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {people.map(p => (
                <span key={p.id} className="inline-flex items-center gap-2 rounded-full bg-slate-100 py-1 pl-1 pr-2 text-sm font-medium">
                  <Avatar person={p} size={26} /> {p.name}
                  <button onClick={() => removePerson(p.id)} title={`Remove ${p.name}`}
                    className="rounded-full px-1 text-slate-400 hover:text-red-600">✕</button>
                </span>
              ))}
              {!people.length && <p className="text-sm text-slate-500">No one yet — add your first person below.</p>}
            </div>
            <div className="mt-4 flex gap-2">
              <input value={newName} onChange={e => setNewName(e.target.value)}
                onKeyDown={e => e.key === "Enter" && addPerson()}
                placeholder="Add a person, e.g. Sara" className={inputCls} maxLength={30} />
              <button onClick={addPerson} className="shrink-0 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Add</button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-sm">
              <button onClick={() => { const d = demoData(); setPeople(d.people); setExpenses(d.expenses); setError(""); resetForm(); }}
                className="rounded-lg bg-slate-100 px-3 py-1.5 font-medium hover:bg-slate-200">Load demo trip</button>
              <button onClick={() => { if (confirm("Clear all people and expenses?")) { setPeople([]); setExpenses([]); resetForm(); } }}
                className="rounded-lg bg-slate-100 px-3 py-1.5 font-medium text-red-600 hover:bg-red-50">Clear all</button>
            </div>
          </section>

          <section className={cardCls}>
            <h2 className="text-lg font-bold">{editingId ? "✏️ Edit expense" : "➕ Add an expense"}</h2>
            <div className="mt-3 space-y-3">
              <input value={title} onChange={e => setTitle(e.target.value)} placeholder="What was it? e.g. Hotel, Dinner, Taxi" className={inputCls} maxLength={80} />
              <div className="grid grid-cols-2 gap-3">
                <input value={amount} onChange={e => setAmount(e.target.value)} type="number" min="0" step="0.01"
                  placeholder={`Amount (${CURRENCIES[currency].symbol.trim()})`} className={inputCls} />
                <input value={date} onChange={e => setDate(e.target.value)} type="date" className={inputCls} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm"><span className="mb-1 block font-medium text-slate-600">Paid by</span>
                  <select value={paidBy} onChange={e => setPaidBy(e.target.value)} className={inputCls}>
                    {people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select></label>
                <label className="text-sm"><span className="mb-1 block font-medium text-slate-600">Category</span>
                  <select value={category} onChange={e => setCategory(e.target.value)} className={inputCls}>
                    {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                  </select></label>
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-600">Split between (shares)</span>
                  <span className="text-xs text-slate-400">0 = not included · 2 = double share</span>
                </div>
                <div className="space-y-1.5">
                  {people.map(p => (
                    <div key={p.id} className="flex items-center gap-2 rounded-lg bg-slate-50 px-2 py-1.5">
                      <Avatar person={p} size={26} />
                      <span className="flex-1 text-sm font-medium">{p.name}</span>
                      <button onClick={() => setShares({ ...shares, [p.id]: Math.max(0, (shares[p.id] ?? 0) - 1) })}
                        className="h-7 w-7 rounded-md bg-white font-bold ring-1 ring-slate-300 hover:bg-slate-100">−</button>
                      <span className="w-6 text-center text-sm font-bold">{shares[p.id] ?? 0}</span>
                      <button onClick={() => setShares({ ...shares, [p.id]: Math.min(10, (shares[p.id] ?? 0) + 1) })}
                        className="h-7 w-7 rounded-md bg-white font-bold ring-1 ring-slate-300 hover:bg-slate-100">+</button>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={submitExpense} disabled={people.length < 1}
                  className="flex-1 rounded-lg bg-emerald-600 px-4 py-2.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                  {editingId ? "Save changes" : "Add expense"}
                </button>
                {editingId && <button onClick={resetForm} className="rounded-lg bg-slate-100 px-4 py-2.5 font-medium hover:bg-slate-200">Cancel</button>}
              </div>
            </div>
          </section>
        </div>

        {/* Right: balances, settle, expenses */}
        <div className="space-y-6 lg:col-span-3">
          <section className={cardCls}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">⚖️ Balances</h2>
              <div className="flex gap-2 text-sm">
                <button onClick={copySummary} className="rounded-lg bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100">
                  {copied ? "✓ Copied!" : "Copy summary"}
                </button>
                <button onClick={downloadCsv} className="rounded-lg bg-slate-100 px-3 py-1.5 font-medium hover:bg-slate-200">CSV</button>
                <button onClick={() => download("splitforge-summary.txt", summaryText(people, expenses, currency))}
                  className="rounded-lg bg-slate-100 px-3 py-1.5 font-medium hover:bg-slate-200">.txt</button>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              {balances.map(b => (
                <div key={b.person.id}>
                  <div className="flex items-center gap-2 text-sm">
                    <Avatar person={b.person} size={28} />
                    <span className="font-semibold">{b.person.name}</span>
                    <span className="text-slate-500">paid {fmt(b.paid, currency)} · share {fmt(b.owed, currency)}</span>
                    <span className={`ml-auto font-bold ${b.net > 0.004 ? "text-emerald-600" : b.net < -0.004 ? "text-red-600" : "text-slate-400"}`}>
                      {b.net > 0.004 ? `gets back ${fmt(b.net, currency)}` : b.net < -0.004 ? `owes ${fmt(-b.net, currency)}` : "settled ✓"}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${b.net >= 0 ? "bg-emerald-500" : "bg-red-400"}`}
                      style={{ width: `${Math.round(Math.abs(b.net) / maxAbsNet * 100)}%` }} />
                  </div>
                </div>
              ))}
              {!people.length && <p className="text-sm text-slate-500">Add people and expenses to see balances.</p>}
            </div>
          </section>

          <section className="rounded-2xl bg-emerald-700 p-5 text-white shadow-sm">
            <h2 className="text-lg font-bold">🤝 Settle up — {settlements.length} payment{settlements.length === 1 ? "" : "s"}</h2>
            <p className="mt-1 text-sm text-emerald-100">The shortest list of payments that makes everyone even. No chains of “pay him, then he pays her”.</p>
            <div className="mt-4 space-y-2">
              {settlements.map((s, i) => (
                <div key={i} className="flex items-center gap-3 rounded-xl bg-white/10 px-4 py-3">
                  <Avatar person={s.from} size={32} />
                  <span className="font-semibold">{s.from.name}</span>
                  <span className="text-emerald-200">pays →</span>
                  <Avatar person={s.to} size={32} />
                  <span className="font-semibold">{s.to.name}</span>
                  <span className="ml-auto text-lg font-extrabold">{fmt(s.amount, currency)}</span>
                </div>
              ))}
              {!settlements.length && <p className="rounded-xl bg-white/10 px-4 py-3 font-medium">🎉 Everyone is settled — no payments needed.</p>}
            </div>
          </section>

          {cats.length > 0 && (
            <section className={cardCls}>
              <h2 className="text-lg font-bold">📊 Where the money went</h2>
              <div className="mt-3 space-y-2">
                {cats.map(c => (
                  <div key={c.category} className="flex items-center gap-3 text-sm">
                    <span className="w-32 shrink-0 font-medium">{c.category}</span>
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-teal-500" style={{ width: `${c.pct}%` }} />
                    </div>
                    <span className="w-28 shrink-0 text-right text-slate-600">{fmt(c.total, currency)} · {c.pct}%</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className={cardCls}>
            <h2 className="text-lg font-bold">🧾 Expenses ({expenses.length})</h2>
            <div className="mt-3 divide-y divide-slate-100">
              {sortedExpenses.map(e => {
                const payer = people.find(p => p.id === e.paidBy);
                const between = Object.keys(e.shares).map(id => people.find(p => p.id === id)?.name ?? "?").join(", ");
                return (
                  <div key={e.id} className="flex items-center gap-3 py-3">
                    {payer && <Avatar person={payer} size={34} />}
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold">{e.title}</div>
                      <div className="truncate text-xs text-slate-500">
                        {payer?.name} paid · {e.category} · {e.date} · split: {between}
                      </div>
                    </div>
                    <div className="font-bold">{fmt(e.amount, currency)}</div>
                    <button onClick={() => editExpense(e)} className="rounded-md px-2 py-1 text-sm text-slate-500 hover:bg-slate-100" title="Edit">✏️</button>
                    <button onClick={() => setExpenses(expenses.filter(x => x.id !== e.id))}
                      className="rounded-md px-2 py-1 text-sm text-slate-500 hover:bg-red-50 hover:text-red-600" title="Delete">🗑️</button>
                  </div>
                );
              })}
              {!expenses.length && <p className="py-4 text-sm text-slate-500">No expenses yet. Add the first one on the left.</p>}
            </div>
          </section>
        </div>
      </div>

      <section className={`${cardCls} mt-6`}>
        <h2 className="text-lg font-bold">How SplitForge works</h2>
        <div className="mt-3 grid gap-4 text-sm text-slate-600 sm:grid-cols-3">
          <p><strong className="text-slate-900">1. Add your group.</strong> Friends on a trip, flatmates, family — anyone sharing costs.</p>
          <p><strong className="text-slate-900">2. Log who paid.</strong> Split equally, give someone a double share (a guest, a bigger room), or set a share to 0 if they sat it out. Splits are penny-accurate — $10 between 3 people is $3.34 / $3.33 / $3.33, never a missing cent.</p>
          <p><strong className="text-slate-900">3. Settle in fewer payments.</strong> Instead of everyone paying everyone back, SplitForge nets all balances and produces the minimum list of transfers. Copy the summary and drop it in your group chat.</p>
        </div>
        <p className="mt-4 text-xs text-slate-400">
          Free forever, no sign-up. Everything runs in your browser and is saved only on this device (localStorage) — your group&apos;s spending never leaves your phone or computer.
        </p>
      </section>

      <footer className="mt-8 text-center text-sm text-slate-500">
        Built with Next.js, TypeScript &amp; Tailwind CSS · SplitForge
      </footer>
    </main>
  );
}
