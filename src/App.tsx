import { useState, type FormEvent } from 'react'
import { generateTargetName, verifyCandidateName } from './api/nameApi'
import type { VerificationResult } from './verifier/nameVerifier'
import './App.css'

function SparklesIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.5c.6 3.7 2.8 5.9 6.5 6.5-3.7.6-5.9 2.8-6.5 6.5-.6-3.7-2.8-5.9-6.5-6.5 3.7-.6 5.9-2.8 6.5-6.5Z" />
      <path d="M19 15.5c.25 1.45 1.05 2.25 2.5 2.5-1.45.25-2.25 1.05-2.5 2.5-.25-1.45-1.05-2.25-2.5-2.5 1.45-.25 2.25-1.05 2.5-2.5Z" />
    </svg>
  )
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3 5.5 5.7v5.7c0 4.2 2.65 7.95 6.5 9.1 3.85-1.15 6.5-4.9 6.5-9.1V5.7L12 3Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h14M14 7l5 5-5 5" />
    </svg>
  )
}

const TESTER_SAMPLE_TARGET = 'Mohammed Al Fayed'
const TESTER_SAMPLE_CANDIDATE = 'Muhammad Alfayed'

function App() {
  const [prompt, setPrompt] = useState(
    "Generate one Arabic-sounding name that includes both 'Al' and 'ibn'. Use no more than five words.",
  )
  const [targetName, setTargetName] = useState<string | null>(TESTER_SAMPLE_TARGET)
  const [manualTarget, setManualTarget] = useState(TESTER_SAMPLE_TARGET)
  const [candidate, setCandidate] = useState(TESTER_SAMPLE_CANDIDATE)
  const [result, setResult] = useState<VerificationResult | null>(null)
  const [generatorError, setGeneratorError] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)
  const [targetSource, setTargetSource] = useState<'generator' | 'tester' | null>('tester')

  const handleGenerate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsGenerating(true)
    try {
      const generated = await generateTargetName(prompt)
      setTargetName(generated)
      setTargetSource('generator')
      setResult(null)
      setGeneratorError('')
    } catch (error) {
      setGeneratorError(error instanceof Error ? error.message : 'Unable to generate a name.')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleTesterTarget = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextTarget = manualTarget.trim()
    if (!nextTarget) return
    setTargetName(nextTarget)
    setTargetSource('tester')
    setResult(null)
  }

  const handleLoadSamplePair = () => {
    setManualTarget(TESTER_SAMPLE_TARGET)
    setTargetName(TESTER_SAMPLE_TARGET)
    setTargetSource('tester')
    setCandidate(TESTER_SAMPLE_CANDIDATE)
    setResult(null)
  }

  const handleVerify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsVerifying(true)
    try {
      setResult(await verifyCandidateName(targetName, candidate))
    } catch (error) {
      setResult({
        match: false,
        confidence: 0,
        reason: error instanceof Error ? error.message : 'Unable to verify this name.',
        error: 'SERVICE_ERROR',
      })
    } finally {
      setIsVerifying(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Namecheck home">
          <span className="brand-mark">N</span>
          <span>Namecheck</span>
        </a>
        <div className="privacy-note">
          <span className="privacy-dot" />
          Generator and verifier are isolated
        </div>
      </header>

      <main>
        <section className="hero-copy">
          <div className="eyebrow">Identity matching, made clear</div>
          <h1>Generate a name.<br />Verify the match.</h1>
          <p>
            Create a target name from any prompt, then test a candidate against it
            with an independent, linguistically aware verifier.
          </p>
        </section>

        <div className="workflow">
          <section className="panel generator-panel">
            <div className="panel-heading">
              <span className="step-number">01</span>
              <span className="panel-icon"><SparklesIcon /></span>
              <div>
                <h2>Generate target</h2>
                <p>Describe the kind of name you need.</p>
              </div>
            </div>

            <form onSubmit={handleGenerate}>
              <label htmlFor="prompt">Generation prompt</label>
              <div className="textarea-wrap">
                <textarea
                  id="prompt"
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  rows={6}
                  placeholder="e.g. Generate an Arabic-sounding name with Al and ibn…"
                />
                <span className="character-count">{prompt.length} characters</span>
              </div>
              {generatorError && <p className="inline-error">{generatorError}</p>}
              <button className="primary-button" type="submit" disabled={isGenerating}>
                <SparklesIcon />
                {isGenerating ? 'Generating…' : 'Generate name'}
              </button>
            </form>

            <div className={`target-display ${targetName ? 'has-target' : ''}`} aria-live="polite">
              <span className="target-label">Latest target</span>
              {targetName ? (
                <>
                  <strong>{targetName}</strong>
                  <span className="target-status">
                    <i />
                    {targetSource === 'tester' ? 'Set by tester shortcut' : 'Ready to verify'}
                  </span>
                </>
              ) : (
                <span className="target-placeholder">Your generated name will appear here</span>
              )}
            </div>
          </section>

          <div className="flow-connector" aria-hidden="true">
            <span><ArrowIcon /></span>
          </div>

          <section className="panel verifier-panel">
            <div className="panel-heading">
              <span className="step-number">02</span>
              <span className="panel-icon verifier-icon"><ShieldIcon /></span>
              <div>
                <h2>Verify candidate</h2>
                <p>Compare using only the latest target string.</p>
              </div>
            </div>

            <form onSubmit={handleVerify}>
              <label htmlFor="candidate">Candidate name</label>
              <input
                id="candidate"
                value={candidate}
                onChange={(event) => {
                  setCandidate(event.target.value)
                  setResult(null)
                }}
                placeholder="Enter a name to compare"
                autoComplete="off"
              />
              <button className="secondary-button" type="submit" disabled={isVerifying}>
                <ShieldIcon />
                {isVerifying ? 'Reviewing…' : 'Verify candidate'}
              </button>
            </form>

            <div className={`result-display ${result ? (result.error ? 'error' : result.match ? 'match' : 'no-match') : ''}`} aria-live="polite">
              {!result ? (
                <div className="result-empty">
                  <ShieldIcon />
                  <strong>Awaiting verification</strong>
                  <span>Set a target, then enter a candidate.</span>
                </div>
              ) : result.error ? (
                <div className="result-content">
                  <span className="result-kicker">Unable to verify</span>
                  <strong>{result.reason}</strong>
                </div>
              ) : (
                <div className="result-content">
                  <div className="result-title-row">
                    <span className="result-badge">{result.match ? 'Match' : 'No match'}</span>
                    <span className="confidence">
                      {result.source === 'llm' ? 'LLM review · ' : 'Rule check · '}
                      {Math.round(result.confidence * 100)}% confidence
                    </span>
                  </div>
                  <strong>{result.match ? 'Names refer to the same identity' : 'Names appear to be different'}</strong>
                  <p>{result.reason}</p>
                  <div className="confidence-track">
                    <span style={{ width: `${result.confidence * 100}%` }} />
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        <section className="tester-panel" aria-label="Tester shortcut">
          <div className="tester-heading">
            <span className="tester-badge">Testers only</span>
            <div>
              <strong>Skip generation and set a target directly</strong>
              <p>
                Use this shortcut to exercise the verifier without calling the generator.
                Normal product flow still starts with generation above.
              </p>
            </div>
          </div>

          <form className="tester-form" onSubmit={handleTesterTarget}>
            <div className="tester-field">
              <label htmlFor="manual-target">Manual target name</label>
              <input
                id="manual-target"
                value={manualTarget}
                onChange={(event) => setManualTarget(event.target.value)}
                placeholder="Paste or type any target name"
                autoComplete="off"
              />
            </div>
            <div className="tester-actions">
              <button className="tester-button" type="submit">
                Use as latest target
              </button>
              <button
                className="tester-button ghost"
                type="button"
                onClick={handleLoadSamplePair}
              >
                Load sample pair
              </button>
            </div>
          </form>
        </section>

        <aside className="architecture-note">
          <span className="lock-icon">⌁</span>
          <div>
            <strong>Black-box by design</strong>
            <p>The verifier receives only the final target string—never the prompt, generation rules, or generator state.</p>
          </div>
          <div className="boundary">
            <span>Generator</span>
            <i />
            <span>name string</span>
            <i />
            <span>Verifier</span>
          </div>
        </aside>
      </main>

      <footer>
        <span>Namecheck</span>
        <p>Hybrid linguistic matching · No shared model context</p>
      </footer>
    </div>
  )
}

export default App
