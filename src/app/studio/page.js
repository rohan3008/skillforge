'use client';

import { useState } from 'react';
import {
  LANGUAGES,
  REGIONS,
  AUDIENCES,
  TONES,
  GOALS,
  DEFAULTS,
} from '@/lib/collabizil-options';

const SAMPLE = `Hey team — quick heads up. We're pushing the launch to next Thursday because QA flagged two blockers. I know it's tight, but let's rally and get these closed. Ping me if anything's on fire.`;

export default function StudioPage() {
  const [text, setText] = useState('');
  const [opts, setOpts] = useState({ ...DEFAULTS });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  const set = (key) => (e) => {
    const raw = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setOpts((o) => ({ ...o, [key]: raw }));
  };

  async function handleAdapt() {
    if (!text.trim()) {
      setError('Enter a message to adapt.');
      return;
    }
    setError('');
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          ...opts,
          formality: Number(opts.formality),
          slang: Number(opts.slang),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Adaptation failed');
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function copyAdapted() {
    if (!result?.adaptedText) return;
    try {
      await navigator.clipboard.writeText(result.adaptedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className="studio">
      <div className="studio-hero">
        <span className="badge badge-skill studio-kicker">Collabizil</span>
        <h1>Adaptation Studio</h1>
        <p>
          Translate complex business communication across languages and cultures — preserving
          meaning while re-tuning tone, nuance, local idiom, and instructional framing for the
          audience you&apos;re actually writing to.
        </p>
      </div>

      <div className="studio-grid">
        {/* ── Composer ── */}
        <section className="glass-card studio-panel">
          <div className="studio-panel-head">
            <h2>Your message</h2>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setText(SAMPLE)}
            >
              Use sample
            </button>
          </div>

          <textarea
            className="input studio-textarea"
            placeholder="Paste the business message, instructions, or process you want to adapt…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={12000}
          />
          <div className="studio-charcount">{text.length.toLocaleString()} / 12,000</div>

          <div className="studio-controls">
            <Field label="From">
              <select className="input" value={opts.sourceLang} onChange={set('sourceLang')}>
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.label}</option>
                ))}
              </select>
            </Field>
            <Field label="To">
              <select className="input" value={opts.targetLang} onChange={set('targetLang')}>
                {LANGUAGES.filter((l) => l.code !== 'auto').map((l) => (
                  <option key={l.code} value={l.code}>{l.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Market / culture">
              <select className="input" value={opts.region} onChange={set('region')}>
                {REGIONS.map((r) => (
                  <option key={r.code} value={r.code}>{r.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Audience">
              <select className="input" value={opts.audience} onChange={set('audience')}>
                {AUDIENCES.map((a) => (
                  <option key={a.code} value={a.code}>{a.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Goal">
              <select className="input" value={opts.goal} onChange={set('goal')}>
                {GOALS.map((g) => (
                  <option key={g.code} value={g.code}>{g.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Tone">
              <select className="input" value={opts.tone} onChange={set('tone')}>
                {TONES.map((t) => (
                  <option key={t.code} value={t.code}>{t.label}</option>
                ))}
              </select>
            </Field>
            <Field label={`Formality — ${FORMALITY_LABELS[opts.formality]}`}>
              <input
                type="range" min="1" max="5" step="1"
                value={opts.formality} onChange={set('formality')}
                className="studio-range"
              />
            </Field>
            <Field label={`Local idiom / slang — ${SLANG_LABELS[opts.slang]}`}>
              <input
                type="range" min="0" max="3" step="1"
                value={opts.slang} onChange={set('slang')}
                className="studio-range"
              />
            </Field>
          </div>

          <label className="studio-toggle">
            <input
              type="checkbox"
              checked={opts.preserveMeaning}
              onChange={set('preserveMeaning')}
            />
            <span>Lock facts, numbers, names &amp; commitments (no reframing)</span>
          </label>

          {error && <div className="studio-error">{error}</div>}

          <button
            type="button"
            className="btn btn-primary btn-lg studio-submit"
            onClick={handleAdapt}
            disabled={loading}
          >
            {loading ? 'Adapting…' : 'Adapt message →'}
          </button>
        </section>

        {/* ── Result ── */}
        <section className="glass-card studio-panel studio-result">
          {!result && !loading && (
            <div className="studio-empty">
              <div className="studio-empty-icon">🌐</div>
              <h3>Your adaptation appears here</h3>
              <p>Set the language, audience, tone, and idiom level, then adapt.</p>
            </div>
          )}

          {loading && (
            <div className="studio-empty">
              <div className="studio-spinner" />
              <p>Reading tone &amp; adapting for your audience…</p>
            </div>
          )}

          {result && !loading && (
            <div className="studio-result-body">
              <div className="studio-panel-head">
                <h2>Adapted message</h2>
                <div className="studio-result-actions">
                  {typeof result.confidence === 'number' && (
                    <span className="badge badge-workflow">
                      {result.confidence}% fidelity
                    </span>
                  )}
                  <button type="button" className="btn btn-ghost btn-sm" onClick={copyAdapted}>
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </div>

              <div className="studio-output">{result.adaptedText}</div>

              {result.toneAnalysis && (
                <div className="studio-tone-row">
                  <ToneChip label="From" value={result.toneAnalysis.originalTone} />
                  <span className="studio-arrow">→</span>
                  <ToneChip label="To" value={result.toneAnalysis.adaptedTone} />
                  {result.toneAnalysis.register && (
                    <span className="badge badge-agent">{result.toneAnalysis.register}</span>
                  )}
                </div>
              )}

              {result.backTranslation && (
                <Section title="Meaning check (back-translation)">
                  <p className="studio-back">{result.backTranslation}</p>
                </Section>
              )}

              {result.nuanceNotes?.length > 0 && (
                <Section title="Tone &amp; nuance decisions">
                  <ul className="studio-notes">
                    {result.nuanceNotes.map((n, i) => (
                      <li key={i}>
                        <span className="studio-note-orig">“{n.original}”</span>
                        <span className="studio-note-arrow"> → </span>
                        <span className="studio-note-adapt">{n.adaptation}</span>
                        <span className="studio-note-reason">{n.reason}</span>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              {result.slangUsed?.length > 0 && (
                <Section title="Local idiom used">
                  <ul className="studio-slang">
                    {result.slangUsed.map((s, i) => (
                      <li key={i}>
                        <strong>{s.term}</strong> — {s.meaning}
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              {result.audienceTips?.length > 0 && (
                <Section title="Delivery tips">
                  <ul className="studio-tips">
                    {result.audienceTips.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </Section>
              )}

              {result.alternatives?.length > 0 && (
                <Section title="Alternatives">
                  <div className="studio-alts">
                    {result.alternatives.map((a, i) => (
                      <div key={i} className="studio-alt">
                        <span className="badge badge-chat">{a.label}</span>
                        <p>{a.text}</p>
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              {result.mock && (
                <p className="studio-mocknote">
                  Running in mock mode — set <code>GEMINI_API_KEY</code> and{' '}
                  <code>MOCK_AI=false</code> for real adaptations.
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

const FORMALITY_LABELS = { 1: 'very casual', 2: 'relaxed', 3: 'standard', 4: 'formal', 5: 'very formal' };
const SLANG_LABELS = { 0: 'none', 1: 'light', 2: 'colloquial', 3: 'rich' };

function Field({ label, children }) {
  return (
    <div className="studio-field">
      <label className="form-label">{label}</label>
      {children}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="studio-section">
      <h4 dangerouslySetInnerHTML={{ __html: title }} />
      {children}
    </div>
  );
}

function ToneChip({ label, value }) {
  return (
    <span className="studio-tonechip">
      <span className="studio-tonechip-label">{label}</span>
      {value}
    </span>
  );
}
