import { useState } from 'react'
import type {
  AnalysisConfiguration,
  ChangeMethod,
} from '../types/network'

interface Props {
  configuration: AnalysisConfiguration
  onApply: (configuration: AnalysisConfiguration) => void
  loading: boolean
}

export default function Configuration({
  configuration,
  onApply,
  loading,
}: Props) {
  const [threshold, setThreshold] = useState(
    configuration.latency_threshold_ms
  )

  const [window, setWindow] = useState(
    configuration.change_window
  )

  const [method, setMethod] = useState<ChangeMethod>(
    configuration.change_method
  )

  const valid =
    Number.isFinite(threshold) &&
    threshold > 0 &&
    threshold <= 60000 &&
    Number.isInteger(window) &&
    window >= 2 &&
    window <= 10000

  return (
    <>
      <section className="panel">
        <h2>Operational state configuration</h2>

        <div className="configuration-field">
          <label htmlFor="latency-threshold">
            Latency threshold (ms)
          </label>

          <input
            id="latency-threshold"
            type="number"
            min={0.01}
            max={60000}
            step="any"
            value={threshold}
            onChange={e => setThreshold(e.target.valueAsNumber)}
          />

          <p>
            Successful measurements exceeding this threshold
            are classified as DEGRADED.
          </p>
        </div>
      </section>

      <section className="panel">
        <h2>Change detection configuration</h2>

        <div className="configuration-field">
          <label htmlFor="detection-method">
            Detection method
          </label>

          <select
            id="detection-method"
            value={method}
            onChange={e => setMethod(e.target.value as ChangeMethod)}
          >
            <option value="fixed">Fixed threshold</option>
            <option value="adaptive">Adaptive threshold</option>
            <option value="statistical">Statistical detection</option>
          </select>

          <p>
            {{
              fixed: 'Detects changes exceeding a fixed latency difference.',
              adaptive: 'Adapts the detection threshold to local latency variability.',
              statistical: 'Evaluates mean differences using estimated variability and temporal dependence.',
            }[method]}
          </p>
        </div>

        <div className="configuration-field">
          <label htmlFor="change-window">
            Detection window (samples)
          </label>

          <input
            id="change-window"
            type="number"
            min={2}
            max={10000}
            step={1}
            value={window}
            onChange={e => setWindow(e.target.valueAsNumber)}
          />

          <p>
            Minimum consecutive samples required: {window * 2}
          </p>
        </div>
      </section>

      <section className="panel">
        <h2>Apply configuration</h2>

        <div className="configuration-actions">
          <button
            className="primary-button"
            disabled={!valid || loading}
            onClick={() => onApply({
              latency_threshold_ms: threshold,
              change_window: window,
              change_method: method,
            })}
          >
            {loading ? 'Analysing...' : 'Apply and reanalyse'}
          </button>

          <button
            className="secondary-button"
            disabled={loading}
            onClick={() => {
              setThreshold(50)
              setWindow(100)
              setMethod('statistical')
            }}
          >
            Restore defaults
          </button>
        </div>

        {!valid && <p>Invalid configuration values.</p>}

        <p>
          Configuration changes affect analytical interpretation,
          not the original recorded measurements.
        </p>
      </section>
    </>
  )
}