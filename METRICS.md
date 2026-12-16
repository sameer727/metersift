# Metrics

## North Star

**Actionable reports delivered per week.** An actionable report is a completed audit with at least one valid workload line and more than $50/month of defensible savings, where its owner did something with it: saved the email, created a public share link, or clicked the Meterline consultation. It is deliberately not visits, sign-ups or audits started. This tool is used a few times a year, usually right after an invoice or a price change; daily active users would measure nothing. Revenue only comes from people who finished a report that found real money and then acted on it, so that is the one number the whole team looks at each Monday.

## Three input metrics

1. **Audit start rate** — visitors to `/` who begin an audit (`/audit` loaded and the form touched) divided by landing visitors. A low number is a messaging or trust problem on the page.
2. **Completion rate** — audits generated divided by audits started. This exposes friction in the wizard: intake fallback frequency, validation errors per line, and how many people abandon on the review step. Broken down by intake versus manual start, because the parser exists to raise this number.
3. **Report action rate** — completed reports that end in a saved email, a share link or a consultation click, divided by completed reports. A high share rate is the growth loop working; a low rate means the report is not convincing enough to forward.

## What to instrument first

Events already recorded: `report_viewed` (with savings band and line count), `email_submitted`, `share_created`, `consultation_clicked`, `audit_completed`, `intake_submitted`. Add `audit_started` and `intake_result` (outcome code: success or the specific failure code) first — they turn the three input metrics above into one query each and tell us whether parser timeouts are hurting completion. Analytics events are anonymous, allowlisted and sit in the same database as audits, so each metric is a small SQL count, not a new tool.

## The number that would change direction

**If actionable reports per week stay below 10 after four weeks of the GTM plan, stop sending traffic.** That would mean fewer than about 40% of the 100-audit monthly target are arriving, or that action rates are far below the 20% assumed in `UNIT_ECONOMICS.md`; either way the next month should be spent on conversations, not distribution. The secondary tripwire is report action rate below 10% for two consecutive weeks: it says the report does not persuade, so the product work moves from acquisition to the results page. Conversely, if actionable reports clear 25 a week with at least a third in the high-savings band, the channel works and the next hire is sales support for Meterline, not more content.
