// Fictional incident evidence and operator-written runbooks; no production system is connected.
export interface Runbook {
  id: string;
  title: string;
  service: string;
  summary: string;
  tags: string[];
  checks: string[];
  mitigation: string;
  recovery: string;
}

export const runbooks: Runbook[] = [
  {
    id: 'RB-001', title: 'PostgreSQL connection pool exhaustion', service: 'API',
    summary: 'Requests queue for database connections after a worker or pool configuration change.',
    tags: ['postgres', 'database', 'pool', 'timeout', 'connections'],
    checks: [
      'Compare active connections with max_connections and each process pool size.',
      'Inspect pg_stat_activity for long transactions and idle-in-transaction sessions.',
      'Compare worker count and pool settings with the last known healthy release.',
    ],
    mitigation: 'If the timing and connection counts support it, propose rolling back the worker-count change. Have an operator review the plan and confirm spare capacity first; do not blindly raise max_connections.',
    recovery: 'Connection waits return to baseline, p95 latency falls below 250ms, and 5xx stays below 1% for ten minutes.',
  },
  {
    id: 'RB-002', title: 'Celery queue backlog', service: 'Workers',
    summary: 'Tasks arrive faster than the workers complete them, or a downstream dependency is stalling.',
    tags: ['celery', 'redis', 'queue', 'backlog', 'tasks', 'workers'],
    checks: [
      'Compare queue depth, oldest task age, arrival rate and completion rate.',
      'Inspect worker heartbeats and task runtime; distinguish slow workers from missing workers.',
      'Check downstream latency and retry counts before adding worker concurrency.',
    ],
    mitigation: 'Propose pausing the nonessential producer if it is safe. Scale workers only after verifying downstream headroom and task idempotency; never purge the queue to hide the backlog.',
    recovery: 'Completion rate exceeds arrival rate, oldest task age drops, and no jobs are lost or duplicated.',
  },
  {
    id: 'RB-003', title: 'WebSocket reconnect storm', service: 'Relay',
    summary: 'Many clients retry together after a deployment, overwhelming connection admission.',
    tags: ['websocket', 'reconnect', 'relay', 'retry', 'jitter', 'disconnect'],
    checks: [
      'Align close codes and disconnect timestamps with the deploy timeline.',
      'Inspect client retry intervals for fixed synchronized retries.',
      'Check admission errors, open sockets and authentication dependency latency.',
    ],
    mitigation: 'Propose exponential backoff with full jitter and a retry cap, plus staged reconnects. Review a rollback if the release changed heartbeats; preserve session authorization checks.',
    recovery: 'Connection attempts spread out, successful sessions stabilize, and admission errors return to baseline.',
  },
  {
    id: 'RB-004', title: 'Deployment regression triage', service: 'Platform',
    summary: 'Separate correlation with a deployment from evidence of a causal change.',
    tags: ['deploy', 'rollback', 'regression', 'release', 'latency'],
    checks: [
      'Compare the first failure time with the rollout and configuration change timestamps.',
      'Compare changed and unchanged instances using the same traffic segment.',
      'Check rollback compatibility, database migrations and in-flight work before acting.',
    ],
    mitigation: 'Write a reversible mitigation proposal with an operator, a success metric and a rollback condition. A nearby deployment is a hypothesis until supported by evidence.',
    recovery: 'The affected and control cohorts converge, and the original user-facing symptom stays resolved.',
  },
];

export const incidents = [
  {
    id: 'INC-1042', service: 'API', title: 'Checkout latency after deployment', severity: 'SEV 2',
    summary: 'Database acquisition waits climbed immediately after the API rollout.',
    metric: '2.8s', metricLabel: 'p95 latency', baseline: '180ms baseline', runbook: 'RB-001',
    timeline: [
      { at: '14:02', text: 'API deployment: process count increased from 4 to 12. Each process kept a pool of 20.' },
      { at: '14:04', text: 'PostgreSQL: 97 / 100 connections active; 71 are idle. Acquisition wait p95: 2.4s.' },
      { at: '14:05', text: 'Checkout p95: 2.8s; 5xx: 6.2%. Database CPU: 28%; query execution p95: 42ms.' },
      { at: '14:08', text: 'No migration in this release. API control instance on the previous config has p95 190ms.' },
    ],
  },
  {
    id: 'INC-1043', service: 'Workers', title: 'Transcoding queue falling behind', severity: 'SEV 3',
    summary: 'A batch import pushed task arrivals above the current completion rate.',
    metric: '4,820', metricLabel: 'queued tasks', baseline: '120 baseline', runbook: 'RB-002',
    timeline: [
      { at: '09:00', text: 'Batch import enabled: task arrival rate rises from 40/min to 240/min.' },
      { at: '09:06', text: 'Eight workers report healthy heartbeats. Completion rate stays at 80/min.' },
      { at: '09:18', text: 'Oldest task age: 18 minutes; downstream storage p95: 90ms, unchanged.' },
      { at: '09:30', text: 'Queue depth: 4,820; retry rate unchanged at 0.4%. No worker crashes recorded.' },
    ],
  },
  {
    id: 'INC-1044', service: 'Relay', title: 'Clients reconnecting in lockstep', severity: 'SEV 2',
    summary: 'A relay restart aligned thousands of fixed-interval client retries.',
    metric: '8.4k', metricLabel: 'attempts / second', baseline: '220/s baseline', runbook: 'RB-003',
    timeline: [
      { at: '17:40', text: 'Relay rolling restart begins. Connected clients receive close code 1012.' },
      { at: '17:41', text: 'Connection attempts peak every five seconds. Clients use a fixed 5s retry interval.' },
      { at: '17:42', text: 'Admission errors: 19%; authentication p95: 75ms, unchanged. CPU peaks at 94%.' },
      { at: '17:44', text: 'Open sessions oscillate between 1,200 and 6,000 in phase with the retry spikes.' },
    ],
  },
];

export type Incident = typeof incidents[number];

// Score words rather than whole phrases so an operator can search a symptom or a technology.
export function searchRunbooks(query: string): Runbook[] {
  const words = [...new Set(query.toLowerCase().match(/[a-z0-9]+/g) ?? [])];
  if (!words.length) return runbooks;
  return runbooks.map((book) => {
    const text = `${book.id} ${book.title} ${book.summary} ${book.tags.join(' ')}`.toLowerCase();
    return { book, score: words.filter((word) => text.includes(word)).length };
  }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score).map(({ book }) => book);
}
