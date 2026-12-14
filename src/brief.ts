// Export observations and operator-written checks; this is not an AI diagnosis or proof of mitigation.
import { runbooks } from './catalog.ts';
import type { Incident } from './catalog.ts';

export function incidentBrief(incident: Incident): string {
  const book = runbooks.find((item) => item.id === incident.runbook)!;
  return [
    `# ${incident.id}: ${incident.title}`, '',
    'Fictional training scenario. No production infrastructure is connected.', '',
    `Service: ${incident.service} | Severity: ${incident.severity}`, '',
    '## Observed evidence', '',
    ...incident.timeline.map(({ at, text }) => `- ${at} — ${text}`), '',
    `## Suggested runbook: ${book.id} — ${book.title}`, '',
    ...book.checks.map((check) => `- [ ] ${check}`), '',
    '## Mitigation proposal for operator review', '', book.mitigation, '',
    '## Recovery criteria', '', book.recovery, '',
    'Generated from the Incident Atlas fixture catalog. No action has been executed.', '',
  ].join('\n');
}
