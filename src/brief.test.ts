// Every exported brief must be traceable to the selected fixture and identify its synthetic origin.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { incidents } from './catalog.ts';
import { incidentBrief } from './brief.ts';

test('brief includes selected evidence, recovery criteria and truthful action status', () => {
  for (const incident of incidents) {
    const brief = incidentBrief(incident);
    assert.ok(brief.includes(incident.id));
    assert.ok(brief.includes(incident.runbook));
    assert.ok(brief.includes('Fictional training scenario'));
    assert.ok(brief.includes('No action has been executed'));
    for (const entry of incident.timeline) assert.ok(brief.includes(entry.text));
    for (const other of incidents.filter((item) => item.id !== incident.id)) {
      assert.ok(!brief.includes(other.id));
    }
  }
});
