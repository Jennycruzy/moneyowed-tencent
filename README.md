# MONEY OWED with Tencent Hunyuan

A support team gets "your service was down, we want our money back" every day. Someone has to work out whether the customer is owed a credit under the written SLA, how much, by when, and then reply. Here Tencent Hunyuan reads the customer's message and writes the reply, and [MONEY OWED](https://github.com/Jennycruzy/moneyowed) decides from the vendor's own outage records and SLA. Code checks every number in the reply before it goes out.

**Telegraph use cases:** #30 (customer resolution with Hunyuan) and #02 (continuous vendor intelligence).

**Page:** https://moneyowed.vercel.app/tencent

```bash
git clone https://github.com/Jennycruzy/moneyowed-tencent && cd moneyowed-tencent
npm install                                   # installs the MONEY OWED engine from GitHub
export OPENROUTER_API_KEY=sk-or-...           # Hunyuan through OpenRouter
npx moneyowed resolve "Hi, Jira was down a lot in June 2026. We are on Jira Premium and pay 12,000 USD a year. Do we get anything back?"
```

```
WINDOW_CLOSED: Jira Premium, 2026-06
  decided by MONEY OWED from Jira's incident records and SLA: https://moneyowed.vercel.app/check/-JkXQWtA

We cannot issue a service credit because the claim window closed on 2026-07-15. Jira uptime was 98.97%, below the
99.9% threshold, and 445 covered minutes would have qualified for a 25% credit of 250 USD, but the claim is now closed.
...
  reply written by tencent/hy4, every number checked against the decision; 2 model calls, $0.0014, 5.3 s
```

## Result: the same customers, three ways

24 messages written the way customers write: yearly and quarterly bills, "last month", "last quarter", a plan with no SLA, a message with no month, three clouds with regions, and two vendors MONEY OWED does not cover. Each right answer was written down before the first run ([the cases](https://github.com/Jennycruzy/moneyowed/blob/build/evidence/tencent/cases.json)).

| How the request is handled | Resolved right | What happens to the customer | Cost per case |
|---|---|---|---|
| **Hunyuan hy4-flash + MONEY OWED** (run 7 Dec 2026) | **24 / 24** | Gets the decision, the amount and the last day to claim, with links to the check and its proof | **$0.0001** |
| Hunyuan hy4 + MONEY OWED (run 1 Dec 2026) | **24 / 24** | Same | $0.0006 |
| Hunyuan hy4-flash with only the message (run 7 Dec 2026) | 2 / 22 | Asked to send the outage dates and times themselves (20 of 22) | $0.00005 |
| Hunyuan hy4 with only the message (run 7 Dec 2026) | 1 / 22 | Asked for more information every time | $0.0005 |

The message-only rows leave out the two vendors MONEY OWED does not cover, since "not covered" describes only MONEY OWED's list. With only the message, Hunyuan never made up an amount, but it never settled a request either: the customer is sent back to find outage times the vendor already published.

**Why not give Hunyuan the vendor's records and let it decide?** That was measured too, on MONEY OWED's 120 hand-counted vendor-periods: each model got the vendor's own incident records, the SLA terms and the counting rules. In money, with a $10,000 bill per service-period ([dollars.json](evidence/dollars.json), `npm run dollars`):

| Deciding | All three marks right (of 120) | Credit owed | Recovered | Missed | Claimed wrongly |
|---|---|---|---|---|---|
| **MONEY OWED engine** (Hunyuan reads and writes) | **120** | $11,500 | **$11,500** | **$0** | **$0** |
| Hunyuan hy4-flash, given the records | 114 | $11,500 | $8,000 | $3,500 (2 periods) | $1,400 (3 periods) |
| Hunyuan hy4 (reasoning on), given the records | 62 | $11,500 | $1,000 | $10,500 (9 periods) | $0 |

A missed credit is money the customer never gets back. A wrong "owed" is a claim the vendor refuses, or a credit a reseller pays out of its own pocket. So the split is: Hunyuan does the language (reading messy messages, writing a clear reply), and the decision comes from the records.

## How a request is resolved

1. **Hunyuan reads the message** into vendor, plan, period, bill, regions and customer name, choosing only from the vendors and plans MONEY OWED covers. A yearly bill becomes the bill for the SLA's period.
2. **Code checks the reading.** The vendor and plan must be on the list; a plan named in the message is matched even if the model leaves it out; "last month" and "last quarter" are worked out from the date in code; a cloud region must be one the vendor lists. Anything missing becomes `NEED_INFO`, with the question to ask the customer.
3. **MONEY OWED decides** from the vendor's own incident records and SLA: `ENTITLED` (amount and last day to claim), `NOT_ENTITLED`, `WINDOW_CLOSED`, `PERIOD_OPEN`, `NO_SLA` (quoting the vendor's sentence) or `NOT_COVERED`. For a vendor it does not cover, `--telegraph 1` buys a second source from Telegraph's ranked miners.
4. **Hunyuan writes the reply** from the decision only. Code then checks every number and date in the reply against the decision; a reply with any other number is replaced by fixed text. In today's run one reply was replaced this way.

## Rerun it

```bash
npm run with-moneyowed -- --model tencent/hy4-flash   # the 24 cases, Hunyuan + MONEY OWED, against the live service (~2 min, about $0.003)
npm run alone -- --model tencent/hy4-flash            # the same messages to Hunyuan alone (about $0.002)
npm run dollars                                       # the 120-period test in money, no key needed
```

Every run's cases, answers, replies and costs are in [evidence/](evidence): [with-moneyowed-hy4-flash.json](evidence/with-moneyowed-hy4-flash.json), [alone-hy4-flash.json](evidence/alone-hy4-flash.json), [alone-hy4.json](evidence/alone-hy4.json). The 1 Dec runs, including the ones that found problems and how each was fixed in code, are in [MONEY OWED's Tencent write-up](https://github.com/Jennycruzy/moneyowed/blob/build/evidence/tencent/README.md).

## Where a support team uses it

- **Command line:** `npx moneyowed resolve "<customer message>"` (add `--json` for a ticketing system).
- **Any agent with MCP:** MONEY OWED's MCP server has the `resolve_complaint` tool.
- **Watching vendors (#02):** `npx moneyowed watch add <vendor>` then `npx moneyowed watch run` on a schedule (cron, OpenClaw or Hermes). It speaks only when something changes: a new credit owed, a claim window about to close, or the vendor changing its SLA terms.

## MONEY OWED repos

Each partner's work has its own repo, with its own results and a way to rerun them. The partner repos install the MONEY OWED engine from the main repo.

| Repo | What it is |
|---|---|
| [moneyowed](https://github.com/Jennycruzy/moneyowed) | The app: website, Telegram bot, command line, MCP server and agent integrations ([live](https://moneyowed.vercel.app)) |
| [moneyowed-sla](https://github.com/Jennycruzy/moneyowed-sla) | Telegraph miner 6198: SLA compliance, uptime, API health and contract answers for any buyer, with a daily public accuracy check |
| [moneyowed-mainnet](https://github.com/Jennycruzy/moneyowed-mainnet) | Every mainnet transaction (real USDC on Solana and Base), rechecked with one command |
| [moneyowed-nvidia](https://github.com/Jennycruzy/moneyowed-nvidia) | NVIDIA (#22, #23): Nemotron in the NeMo Agent Toolkit with MONEY OWED's tools, cost per completed job and results in dollars |
| **moneyowed-tencent** | This repo. Tencent (#30, #02): support requests resolved with Hunyuan, against Hunyuan alone |
| [moneyowed-statseeker](https://github.com/Jennycruzy/moneyowed-statseeker) | Statseeker, Walmart, CVS (#39-#44): carrier SLA credits across 2,000 stores from Statseeker telemetry |

## License

MIT
