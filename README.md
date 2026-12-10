# SplitForge — Split Group Expenses, Settle in the Fewest Payments

SplitForge splits shared group expenses fairly and works out the **minimum list of payments** that makes everyone even. Perfect for trips with friends, flatmates, family dinners and office lunches.

**Live demo:** https://splitforge-dilawars-projects-825d5766.vercel.app/

## Features

- **Group management** — add up to 20 people, each with a colour avatar
- **Expense logging** — title, amount, who paid, category, date; edit or delete any expense
- **Equal or weighted shares** — give someone a double share (a guest, a bigger room) or set their share to 0 if they sat it out
- **Penny-accurate splits** — $10 between 3 people is $3.34 / $3.33 / $3.33, never a missing cent (largest-remainder rounding)
- **Live balances** — who paid, whose share, who gets money back and who owes, with visual bars
- **Minimum-payment settle-up** — balances are netted and a greedy algorithm produces the shortest list of "X pays Y" transfers
- **Category breakdown** — where the money went, with percentages
- **8 currencies** — USD, EUR, GBP, PKR, INR, AED, CAD, AUD
- **Copy summary** for your group chat, plus CSV and .txt export
- **Demo trip** one click away, and everything is saved in `localStorage`
- **100% client-side** — no sign-up, no backend, no API keys; your group's spending never leaves the browser

## Tech stack

- [Next.js 14](https://nextjs.org/) (App Router)
- React 18 + TypeScript
- Tailwind CSS

## Run locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## How the settle-up works

1. Every expense is divided between its participants by share weight, penny-accurately.
2. Each person's balance = total they paid − total of their shares.
3. The biggest debtor pays the biggest creditor, repeatedly — this nets out all the "pay him, then he pays her" chains into the fewest possible payments.

Built by [Dilawar Ayaz](https://github.com/dilawarayaz) as part of a daily build-in-public portfolio series.
