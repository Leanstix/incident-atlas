// The workbench combines inspectable evidence with the SDK's real connection, streaming and tool loop.
import { useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AiConnect } from '@tensorpass/aiconnect';
import { AiChatInline, AiConnectProvider, ConnectButton } from '@tensorpass/aiconnect-react';
import type { AiModuleHandle } from '@tensorpass/aiconnect-react';
import '@tensorpass/aiconnect-react/styles.css';
import { incidentBrief } from './brief.ts';
import { incidents, runbooks, searchRunbooks } from './catalog.ts';
import type { Incident, Runbook } from './catalog.ts';
import { createTools, SYSTEM } from './tools.ts';
import './style.css';

const client = new AiConnect();

function exportBrief(incident: Incident) {
  const url = URL.createObjectURL(new Blob([incidentBrief(incident)], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${incident.id}-brief.md`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function RunbookCard({ book }: { book: Runbook }) {
  return <article className="runbook-card">
    <div className="eyebrow">{book.id} <span> / {book.service}</span></div>
    <h3>{book.title}</h3><p>{book.summary}</p>
    <h4>Next checks</h4>
    <ol>{book.checks.map((check) => <li key={check}>{check}</li>)}</ol>
    <div className="proposal"><h4>Mitigation proposal</h4><p>{book.mitigation}</p></div>
    <h4>Recovery signal</h4><p>{book.recovery}</p>
  </article>;
}

function Investigation({ incident }: { incident: Incident }) {
  const [tab, setTab] = useState<'evidence' | 'runbook'>('evidence');
  const [calls, setCalls] = useState<string[]>([]);
  const chat = useRef<AiModuleHandle>(null);
  const tools = useMemo(() => createTools((name) => setCalls((items) => [...items, name])), []);
  const book = runbooks.find((item) => item.id === incident.runbook)!;
  const question = `Investigate ${incident.id}. Read its evidence and the relevant runbook, separate observations from hypotheses, and propose safe next checks and recovery criteria.`;

  return <>
    <div className="incident-heading">
      <div><div className="eyebrow"><span className="status-dot" /> Investigation / {incident.id}</div>
        <h2>{incident.title}</h2><p>{incident.summary}</p></div>
      <button className="secondary" onClick={() => exportBrief(incident)}>Export brief <span aria-hidden="true">↗</span></button>
    </div>
    <div className="metrics">
      <div><span className="label">Observed impact</span><strong>{incident.metric}</strong><span>{incident.metricLabel}</span></div>
      <div><span className="label">Reference point</span><strong className="small-metric">{incident.baseline}</strong><span>From the scenario evidence</span></div>
      <div><span className="label">Investigation mode</span><strong className="small-metric"><span className="status-dot" /> Read only</strong><span>No infrastructure actions</span></div>
    </div>
    <div className="workspace-grid">
      <section className="evidence-panel" aria-label="Incident details">
        <div className="panel-tabs" role="tablist" aria-label="Evidence view">
          <button role="tab" aria-selected={tab === 'evidence'} aria-controls="evidence-content" id="tab-evidence" onClick={() => setTab('evidence')}>Evidence timeline <span>04</span></button>
          <button role="tab" aria-selected={tab === 'runbook'} aria-controls="runbook-content" id="tab-runbook" onClick={() => setTab('runbook')}>Runbook <span>01</span></button>
        </div>
        {tab === 'evidence' ? <div id="evidence-content" role="tabpanel" aria-labelledby="tab-evidence" className="evidence-content">
          <div className="panel-intro"><h3>Start with what you know.</h3><p>Observed facts from this fictional incident. The explanation still needs to be tested.</p></div>
          <ol className="timeline">{incident.timeline.map(({ at, text }, index) => <li key={at}>
            <div className="timeline-mark">{String(index + 1).padStart(2, '0')}</div>
            <div><time>{at} UTC</time><p>{text}</p><span className="source-tag">{incident.id} · evidence {index + 1}</span></div>
          </li>)}</ol>
          <button className="ask-button" onClick={() => chat.current?.ask(question)}>Investigate with my AI <span aria-hidden="true">→</span></button>
        </div> : <div id="runbook-content" role="tabpanel" aria-labelledby="tab-runbook" className="evidence-content"><RunbookCard book={book} /></div>}
        <div className="panel-foot">SYNTHETIC EVIDENCE <span>Human review before any action</span></div>
      </section>
      <section className="ai-panel" aria-label="AI investigation">
        <div className="ai-panel-heading"><span className="ai-icon" aria-hidden="true">✳</span><div><h3>Your incident copilot</h3><p>Your account. Grounded in the evidence.</p></div><span className="sdk-badge">AI CONNECT</span></div>
        <AiChatInline
          ref={chat} tools={tools} system={`${SYSTEM}\nThe selected incident is ${incident.id}.`}
          title="Investigation chat" intro="Connect your AI. Follow the evidence."
          placeholder={`Ask about ${incident.id}…`}
          suggestions={[`What could explain ${incident.id}?`, `Which checks should I run for ${incident.id}?`]}
          toolLabels={{ read_incident: 'Reading incident evidence', search_runbooks: 'Searching runbooks', read_runbook: 'Reading recovery checks' }}
          credit footer="Fictional data · No commands are executed"
        />
        <details className="trace"><summary>Evidence tool activity <span>{calls.length} calls</span></summary>
          {calls.length ? <ol>{calls.map((name, i) => <li key={i}><code>{name}</code><span>Completed</span></li>)}</ol> : <p>No tools called in this view yet. Activity appears when the AI reads the catalog.</p>}
        </details>
      </section>
    </div>
  </>;
}

function App() {
  const [selected, setSelected] = useState(incidents[0]);
  const [view, setView] = useState<'incidents' | 'library'>('incidents');
  const [query, setQuery] = useState('');
  const books = searchRunbooks(query);

  return <AiConnectProvider client={client}>
    <a className="skip-link" href="#workbench">Skip to workbench</a>
    <header className="topbar"><a className="brand" href="./"><span className="brand-symbol" aria-hidden="true">▧</span><span>incident<span className="brand-light">atlas</span><small>INVESTIGATION WORKBENCH</small></span></a>
      <div className="topbar-right"><span className="sandbox"><span className="status-dot" /> Training workspace</span><ConnectButton /></div>
    </header>
    <div className="shell">
      <aside className="sidebar"><div className="workspace-name"><span className="workspace-avatar">IA</span><div>Engineering sandbox<small>Fictional incidents only</small></div></div>
        <nav aria-label="Workspace"><button className={view === 'incidents' ? 'nav-item active' : 'nav-item'} onClick={() => setView('incidents')}><span aria-hidden="true">◫</span> Investigations <span className="count">3</span></button>
          <button className={view === 'library' ? 'nav-item active' : 'nav-item'} onClick={() => setView('library')}><span aria-hidden="true">▤</span> Runbook library <span className="count">4</span></button></nav>
        <div className="sidebar-label">SCENARIO QUEUE <span>03</span></div>
        <div className="incident-list">{incidents.map((incident) => <button key={incident.id} className={incident.id === selected.id && view === 'incidents' ? 'incident-item selected' : 'incident-item'} onClick={() => { setSelected(incident); setView('incidents'); }} aria-pressed={incident.id === selected.id && view === 'incidents'}>
          <span className="incident-meta">{incident.id}<span className="severity">{incident.severity}</span></span><strong>{incident.title}</strong><span className="service-name"><span className="status-dot" />{incident.service}</span>
        </button>)}</div>
        <div className="sidebar-bottom"><h3>Evidence before action.</h3><p>Inspect the timeline, find a runbook, and investigate with your own AI account.</p><a href="https://github.com/Leanstix/incident-atlas" target="_blank" rel="noreferrer">View source <span aria-hidden="true">↗</span></a></div>
      </aside>
      <main id="workbench" tabIndex={-1}>
        <div className="breadcrumb">WORKSPACE <span>/</span> {view === 'incidents' ? 'INVESTIGATIONS' : 'RUNBOOK LIBRARY'}<span className="readonly-badge">READ ONLY</span></div>
        <div className="notice"><span aria-hidden="true">ⓘ</span><p>This is a training workspace with fictional data. AI answers require your own account via AI Wallet or OpenRouter. You can inspect every scenario without connecting.</p></div>
        {view === 'incidents' ? <Investigation key={selected.id} incident={selected} /> : <>
          <div className="incident-heading"><div><div className="eyebrow">Operator knowledge / 04 runbooks</div><h2>A starting point for the next check.</h2><p>Search the same catalog the AI can read. Every proposed action needs operator review.</p></div></div>
          <label className="search-label">Search runbooks<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try database, queue, or reconnect…" /></label>
          <p role="status" className="result-count">{books.length} {books.length === 1 ? 'runbook' : 'runbooks'} found</p>
          <div className="library-grid">{books.map((book) => <RunbookCard key={book.id} book={book} />)}</div>
          {!books.length && <div className="empty-state"><h3>No matching runbooks.</h3><p>Try a symptom or technology such as latency, redis, or websocket.</p><button className="secondary" onClick={() => setQuery('')}>Clear search</button></div>}
        </>}
        <footer className="page-footer"><span>Built by <a href="https://github.com/Leanstix">Olamilekan Aleshinloye</a></span><span>React + TypeScript + TensorPass AI Connect</span></footer>
      </main>
    </div>
  </AiConnectProvider>;
}

createRoot(document.getElementById('root')!).render(<App />);
