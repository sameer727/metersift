# Metrics

## North Star

Actionable reports delivered per week. An actionable report is a completed audit with at least one valid workload line and more than 50 dollars a month of defensible savings, where the owner saves an email, creates a public share link or clicks the Meterline consultation within 7 days of report creation. Count each report once, even if it is shared more than once, and report email, share and consultation actions separately because only email and consultation clicks are contactable. This tool is used a few times a year, usually after an invoice or a price change, so daily active users would measure the wrong thing.

## Three input metrics

1. **Audit start rate:** visitors who begin an audit divided by landing visitors. Low means a messaging or trust problem.
2. **Completion rate:** audits generated divided by audits started, split by intake versus manual start. This exposes wizard friction.
3. **Report action rate:** completed reports ending in a saved email, share link or consultation click, divided by completed reports. Low means the report is not convincing enough to forward.

## What to instrument first

Events already recorded: `audit_started`, `workload_added`, `intake_used`, `audit_completed`, `report_viewed`, `report_shared`, `lead_submitted`, `consultation_clicked`, `price_alert_requested`. Add `intake_result` with the specific failure code (`timeout`, `schema_invalid`, `budget_exhausted`) first: today a failure is only `intake_used` with `fallback: 1`, which cannot separate a parser timeout from a user giving up. Events are anonymous and allowlisted, so each metric is a small SQL count.

## The number that would change direction

If actionable reports stay below 3 a week after four weeks of the GTM plan, stop sending traffic and spend the next month on conversations. The plan targets 100 completed audits in month one and a 20 percent email action rate, which implies about 5 actionable reports a week before the above-50-dollars filter. A tripwire above that level would fire even if the plan worked. The secondary tripwire is report action rate below 10 percent for two consecutive weeks. That says the report does not persuade, so product work moves from acquisition to the results page. If actionable reports clear 10 a week with at least a third in the high-savings band, the channel is working better than the first-month model and sales support becomes the next bottleneck.
