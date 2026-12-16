# The Demo pages

Two pages in the **Demo** section of the left navigation show Claude doing work an account manager does by
hand. They stand apart from the rest of the app: their clients, carriers and documents are made up, and
nothing they do touches a client, policy or task.

| Page | What it shows |
|---|---|
| Policy check | The policy a carrier issued, compared with what was submitted and bound. The result is a pass, or a list of discrepancies with what to do about each and a drafted email to the carrier. |
| Quote comparison | Two to four quotes on one submission, side by side. The account manager picks which quotes to show and a summary or detailed view, and saves a PDF for the client. |

## Presenting

Click **Reset demo** on each page first to clear old results. A policy check takes 25 to 40 seconds and a
quote comparison 45 to 60. If the connection is poor, run the case beforehand and use **Replay Claude's
work**: it plays the saved run at three times the speed and says on screen that it is a replay.

Good policy checks to show:

| Client | Why |
|---|---|
| Haw River Framing LLC | Five errors of different kinds, including an added exclusion that takes away most of the client's coverage |
| Bellweather Janitorial Services, Inc. | A clean policy: every item verified, then a pass |
| Copperline Courier, Inc. | Another clean one, with a vehicle schedule |

Good quote comparisons to show:

| Client | Why |
|---|---|
| Blackjack Oak Builders LLC | Four quotes, and the cheapest excludes the work the client does. Leave out Atlas Specialty and the summary is rewritten without it |
| Union Mill Self Storage | Four property quotes with different valuation, coinsurance and wind deductibles |

Changing the quotes or the view updates the table at once, because Claude has already read every quote.
Only the written summary is redone for a new set of quotes. The PDF never mentions a quote that was left
out; the record on the page says which ones were.

## How it works

- The documents are drawn in code from `web/src/lib/demo/policy-cases.ts` and `quote-cases.ts`, with dates
  counted from today, so they never go stale. Their wording is our own, not a bureau form.
- Claude gets only the PDFs. The errors planted in them are listed in the same files as an answer key,
  which is never sent.
- After Claude answers, code checks the amounts again and adds up each quote's total.
- Runs and saved PDFs are in `demo_runs` and `demo_presentations` (`web/migrations/012_demo_pages.sql`).
- One person can have two runs going at once, and 60 an hour.

## Checking Claude against the answer key

```bash
cd web && npm run demo:score
```

This runs all 36 cases and costs about $6.50 in Claude usage. Name cases to run only those, and add
`--times=3` to repeat them:

```bash
cd web && npm run demo:score -- pc-01 qc-01 --times=3
```

Run it after changing a prompt, a document or the model.
