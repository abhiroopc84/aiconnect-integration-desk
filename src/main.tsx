import { useState } from 'react';
import type { FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { AiConnect } from '@tensorpass/aiconnect';
import { AiConnectProvider, useAiChat, useAiConnect } from '@tensorpass/aiconnect-react';
import '@tensorpass/aiconnect-react/styles.css';
import { getCheck, searchChecks, stages } from './guide';
import type { Stage } from './guide';
import { guideTools } from './tools';
import './styles.css';

const client = new AiConnect({
  siteKey: import.meta.env.VITE_TENSORPASS_SITE_KEY || undefined,
  signInCallback: new URL('callback.html', window.location.href).pathname,
});

const system = [
  'You help developers troubleshoot the TensorPass AI Connect SDK.',
  'First call search_integration_checks with short keywords. Read the best matching check before answering.',
  'Use the retrieved checks as your factual source. Give actionable steps and the exact official documentation URL from the tool.',
  'If there is no relevant check, say so and ask for their stack and symptom. Avoid requests for credentials or tokens.',
].join(' ');

function Assistant() {
  const { openPicker, state, client } = useAiConnect();
  const { turns, send, stop, reset, busy, error, connected, answering } = useAiChat({ system, tools: guideTools });
  const [draft, setDraft] = useState('');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !answering || !draft.trim()) return;
    void send(draft.trim());
    setDraft('');
  }

  return (
    <aside className="assistant" aria-labelledby="assistant-title">
      <div className="assistant-heading">
        <span className="symbol" aria-hidden="true">✦</span>
        <div>
          <h2 id="assistant-title">AI troubleshooting</h2>
          <p>Powered by AI Connect</p>
        </div>
      </div>
      <div className="connection">
        <span><span className={connected ? 'dot connected' : 'dot'} />{state.status === 'connected' ? state.providerName : 'AI account disconnected'}</span>
        {state.status === 'connected' ? (
          <button disabled={busy} onClick={() => void client.disconnect()}>Disconnect</button>
        ) : (
          <button className="primary" onClick={openPicker}>Connect an AI</button>
        )}
      </div>
      {!turns.length && (
        <div className="assistant-empty">
          <h3>Describe what’s failing</h3>
          <p>Ask about a setup problem. The assistant can read the same checklists shown here and exposes the lookups it makes.</p>
          <button className="example" onClick={() => setDraft('Why are free answers missing from my Vite app?')}>Why are free answers missing from my Vite app?</button>
          <button className="example" onClick={() => setDraft('My answer streams, but a second question disappears. What should I check?')}>Why does a second question disappear?</button>
        </div>
      )}
      {!!turns.length && (
        <div className="transcript" aria-label="Conversation">
          {turns.map((turn, i) => (
            <article key={i}>
              <p className="question">{turn.question}</p>
              {turn.tools.map(({ call, result }) => (
                <details className="trace" key={call.id}>
                  <summary>{call.name} · {result === null ? 'Running' : 'Complete'}</summary>
                  <pre>{JSON.stringify(call.arguments, null, 2)}</pre>
                  {result !== null && <pre>{result}</pre>}
                </details>
              ))}
              {turn.answer && <p className="answer">{turn.answer}</p>}
              {turn.tools.flatMap(({ call, result }) => {
                if (result === null || call.name !== 'read_integration_check' || typeof call.arguments.id !== 'string') return [];
                return getCheck(call.arguments.id)?.source ?? [];
              }).map(({ title, url }, index) => (
                <a className="answer-source" key={index} href={url}>{title} ↗</a>
              ))}
              {turn.stopped && <p className="muted">Answer stopped.</p>}
            </article>
          ))}
        </div>
      )}
      {busy && <p className="chat-feedback" role="status">Working on your question…</p>}
      {error && <p className="chat-feedback error" role="alert">{error}</p>}
      <form className="composer" onSubmit={submit}>
        <label htmlFor="question">Your question</label>
        <textarea id="question" rows={3} maxLength={1200} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="What are you trying to fix?" />
        <div className="composer-actions">
          {turns.length > 0 && <button type="button" disabled={busy} onClick={reset}>Clear chat</button>}
          {busy ? <button type="button" onClick={stop}>Stop</button> : <button className="primary" disabled={!answering || !draft.trim()}>Ask</button>}
        </div>
      </form>
    </aside>
  );
}

function App() {
  const [query, setQuery] = useState('');
  const [stage, setStage] = useState<Stage | undefined>();
  const results = searchChecks(query, stage);

  return (
    <>
      <a className="skip" href="#main">Skip to diagnostic checks</a>
      <header className="topbar">
        <div className="shell topbar-inner">
          <div className="brand"><span className="symbol" aria-hidden="true">⌘</span> Integration Desk</div>
          <a href="https://tensorpass.app/docs">AI Connect docs ↗</a>
        </div>
      </header>
      <main id="main" className="shell">
        <header className="intro">
          <h1>Troubleshoot AI Connect.</h1>
          <p>Find practical checks for wallet connections, site keys, tool calls, and deployment.</p>
        </header>
        <div className="layout">
          <section className="checklist" aria-labelledby="checklist-title">
            <div className="section-heading"><h2 id="checklist-title">Diagnostic checks</h2><span role="status">{results.length} {results.length === 1 ? 'check' : 'checks'}</span></div>
            <label className="sr-only" htmlFor="search">Search diagnostic checks</label>
            <input id="search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by symptom, e.g. missing wallet" />
            <div className="filters" aria-label="Filter by integration stage">
              {[undefined, ...stages].map((item) => (
                <button key={item ?? 'all'} aria-pressed={item === stage} onClick={() => setStage(item)}>{item ?? 'All'}</button>
              ))}
            </div>
            <div className="results">
              {results.map((check) => (
                <details className="check" key={check.id}>
                  <summary>
                    <span className="check-copy">
                      <span className="stage">{check.stage}</span>
                      <strong>{check.title}</strong>
                      <span className="muted">{check.symptom}</span>
                    </span>
                    <span className="expand" aria-hidden="true">+</span>
                  </summary>
                  <div className="check-body">
                    <ol>{check.steps.map((step) => <li key={step}>{step}</li>)}</ol>
                    <a href={check.source.url}>{check.source.title} ↗</a>
                  </div>
                </details>
              ))}
              {results.length === 0 && (
                <div className="no-results">
                  <p>No checks match your search.</p>
                  <button onClick={() => { setQuery(''); setStage(undefined); }}>Reset filters</button>
                </div>
              )}
            </div>
          </section>
          <Assistant />
        </div>
      </main>
      <footer className="shell footer">Independent demo for the TensorPass AI Connect SDK</footer>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <AiConnectProvider client={client}>
    <App />
  </AiConnectProvider>,
);
