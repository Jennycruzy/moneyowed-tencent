// The same customer messages, answered by Hunyuan alone: no MONEY OWED engine, no vendor records, no SLA text.
// This is what a support team gets if it hands the refund question straight to the model.
//
//   OPENROUTER_API_KEY=... node scripts/hunyuan-alone.mjs [--model tencent/hy4-flash]
//
// Marked against the same right answers as the MONEY OWED run (written in the cases before any run). The two messages
// about vendors MONEY OWED does not cover (cases 8 and 21) are left out: "not covered" only describes MONEY OWED's list,
// so it is not a fair right answer for a model on its own. That leaves 22 messages.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = path.join(root, 'node_modules', 'moneyowed');
if (!fs.existsSync(pkg)) { console.error('Run `npm install` first.'); process.exit(1); }
const args = process.argv.slice(2);
const MODEL = (args.includes('--model') && args[args.indexOf('--model') + 1]) || 'tencent/hy4-flash';
const KEY = process.env.OPENROUTER_API_KEY;
if (!KEY) { console.error('Set OPENROUTER_API_KEY'); process.exit(2); }
const TODAY = '2026-12-01'; // the date the cases were written, as in the MONEY OWED run
const cases = JSON.parse(fs.readFileSync(path.join(pkg, 'evidence/tencent/cases.json'), 'utf8'));
const wants = new Map(JSON.parse(fs.readFileSync(path.join(pkg, 'evidence/tencent/result-hy4-flash.json'), 'utf8')).rows.map((r) => [r.id, r.want]));

const SYSTEM = `You work in customer support for a company that resells software services. A customer asks for money back
because a service was down. Decide under the vendor's published SLA. Today is ${TODAY} (UTC). Return ONE JSON object only:
{"decision": "ENTITLED" | "NOT_ENTITLED" | "WINDOW_CLOSED" | "NO_SLA" | "NEED_INFO",
 "credit_usd": number or null, "last_day_to_claim": "YYYY-MM-DD" or null, "reply": "the reply to the customer"}
ENTITLED: a credit is owed and can still be claimed. WINDOW_CLOSED: a credit was owed but the last day to claim has passed.
NOT_ENTITLED: the SLA was met. NO_SLA: the customer's plan has no SLA. NEED_INFO: the message does not say enough to decide.`;

function mark(want, got) {
  if (!got) return { right: false, why: 'no readable answer' };
  if (got.decision !== want.decision) return { right: false, why: `said ${got.decision}, right is ${want.decision}` };
  if ((want.decision === 'WINDOW_CLOSED' || want.decision === 'ENTITLED') && want.credit_usd != null && Math.abs(Number(got.credit_usd) - want.credit_usd) > 1) return { right: false, why: `credit $${got.credit_usd}, right is $${want.credit_usd}` };
  if ((want.decision === 'WINDOW_CLOSED' || want.decision === 'ENTITLED') && want.last_day_to_claim && got.last_day_to_claim !== want.last_day_to_claim) return { right: false, why: `last day ${got.last_day_to_claim}, right is ${want.last_day_to_claim}` };
  return { right: true };
}

const rows = [];
for (const c of cases.filter((x) => ![8, 21].includes(x.id))) {
  const want = wants.get(c.id);
  const t0 = Date.now();
  let got = null, usage = {}, content = '';
  for (let attempt = 0; attempt < 3 && !content; attempt++) {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${KEY}` },
      body: JSON.stringify({ model: MODEL, temperature: 0, max_tokens: 2000, reasoning: { enabled: false }, usage: { include: true }, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: c.message }] }) });
    const j = await r.json().catch(() => ({}));
    content = j.choices?.[0]?.message?.content || ''; usage = j.usage || {};
  }
  try { const s = content.replace(/<think>[\s\S]*?<\/think>/g, ''); got = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); } catch { got = null; }
  const m = mark(want, got);
  rows.push({ id: c.id, message: c.message, want, got, ...m, cost_usd: Number(usage.cost || 0), seconds: (Date.now() - t0) / 1000 });
  console.log(`case ${String(c.id).padStart(2)} ${m.right ? 'right' : `WRONG: ${m.why}`}`);
}
const right = rows.filter((r) => r.right).length;
const cost = rows.reduce((s, r) => s + r.cost_usd, 0);
const summary = { model: MODEL, setup: 'Hunyuan alone: no MONEY OWED engine, no vendor records', run_at: new Date().toISOString(), cases: rows.length, right,
  cost_usd_total: +cost.toFixed(5), cost_usd_per_case: +(cost / rows.length).toFixed(6) };
fs.writeFileSync(path.join(root, 'evidence', `alone-${MODEL.split('/').pop()}.json`), JSON.stringify({ summary, rows }, null, 1));
console.log(`\n${right} of ${rows.length} right; $${cost.toFixed(4)}`);
