import { useEffect, useState } from 'react'
import {
  Activity,
  LayoutDashboard,
  Network,
  Clock,
  ChartNoAxesCombined,
  Waves,
  Database,
  Settings,
  ShieldCheck,
  RefreshCw,
  ArrowUpRight,
  AlertTriangle,
} from 'lucide-react'

import {
  getDatasets,
  getHealth,
  analyseDataset,
  getObservations,
} from './services/api'

import type {
  Dataset,
  AnalysisResult,
  AnalysisConfiguration,
  Observation,
} from './types/network'

import LatencyChart from './components/LatencyChart'
import Latency from './pages/Latency'
import Reliability from './pages/Reliability'
import StateAnalysis from './pages/StateAnalysis'
import Recovery from './pages/Recovery'
import ChangeDetection from './pages/ChangeDetection'
import Dependence from './pages/Dependence'
import Observations from './pages/Observations'
import Configuration from './pages/Configuration'

import './App.css'

const navigation = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Latency', icon: Activity },
  { label: 'Reliability', icon: ShieldCheck },
  { label: 'State analysis', icon: Network },
  { label: 'Recovery', icon: Clock },
  { label: 'Change detection', icon: ChartNoAxesCombined },
  { label: 'Dependence', icon: Waves },
  { label: 'Observations', icon: Database },
  { label: 'Configuration', icon: Settings },
]

interface StreamIdentity {
  agent_id: string
  session_id: string
  stream_id: string
}

const defaults: AnalysisConfiguration = {
  latency_threshold_ms: 50,
  change_window: 100,
  change_method: 'statistical',
}

function streamKey(item: StreamIdentity) {
  return JSON.stringify([
    item.agent_id,
    item.session_id,
    item.stream_id,
  ])
}

function percentage(value: number | null | undefined) {
  return value == null
    ? 'N/A'
    : `${(value * 100).toFixed(2)}%`
}

function Overview({
  analysis,
  observations,
}: {
  analysis: AnalysisResult
  observations: Observation[]
}) {
  const reliability = analysis.reliability[0]
  const latency = analysis.latency[0]
  const states = analysis.operational_states[0]

  return (
    <>
      <section className="metrics-grid">
        {[
          {
            label: 'Observed success',
            value: percentage(reliability?.observed_success_rate),
            description: 'Valid measurement outcomes',
            colour: 'cyan',
          },
          {
            label: 'Measurement coverage',
            value: percentage(reliability?.measurement_coverage),
            description: 'Valid scheduled slots',
            colour: 'green',
          },
          {
            label: 'Mean latency',
            value: latency?.mean_ms == null
              ? 'N/A'
              : `${latency.mean_ms.toFixed(2)} ms`,
            description: 'Successful probes only',
            colour: 'cyan',
          },
          {
            label: 'Recovery events',
            value: String(analysis.recoveries.length),
            description: 'Observed state transitions',
            colour: 'green',
          },
        ].map(metric => (
          <article className="metric-card" key={metric.label}>
            <div className="metric-label">
              {metric.label}
              <ArrowUpRight size={15} />
            </div>

            <div className={`metric-value ${metric.colour}`}>
              {metric.value}
            </div>

            <div className="metric-description">
              {metric.description}
            </div>
          </article>
        ))}
      </section>

      <section className="panel">
        <h2>Operational state timeline</h2>
        <p>Scheduled measurement slots</p>

        <div className="state-timeline">
          {analysis.state_runs.map(run => (
            <div
              key={run.run_id}
              className={`state-block ${run.state.toLowerCase()}`}
              style={{ flex: run.slots }}
              title={`${run.state}: slots ${run.start_seq}–${run.end_seq}`}
            />
          ))}
        </div>

        <div className="legend">
          {['HEALTHY', 'DEGRADED', 'FAILED', 'UNKNOWN'].map(state => (
            <span key={state}>
              <i className={state.toLowerCase()} />
              {state}
            </span>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Latency investigation</h2>
        <p>Measured round-trip time and recovery events</p>

        <LatencyChart
          observations={observations}
          recoveries={analysis.recoveries}
          threshold={analysis.configuration.latency_threshold_ms}
        />
      </section>

      <section className="details-grid">
        <article className="panel">
          <h2>Measurement integrity</h2>

          {[
            ['Scheduled slots', reliability?.scheduled],
            ['Executed probes', reliability?.executed],
            ['Valid measurements', reliability?.valid_measurements],
            ['Scheduler misses', reliability?.scheduler_missed],
            ['Measurement errors', reliability?.measurement_errors],
            ['Timeouts', reliability?.timeouts],
          ].map(([label, value]) => (
            <div className="detail-row" key={label}>
              <span>{label}</span>
              <strong>{value ?? 'N/A'}</strong>
            </div>
          ))}
        </article>

        <article className="panel">
          <h2>Operational distribution</h2>

          {[
            ['Healthy', states?.healthy, 'healthy'],
            ['Degraded', states?.degraded, 'degraded'],
            ['Failed', states?.failed, 'failed'],
            ['Unknown', states?.unknown, 'unknown'],
          ].map(([label, value, colour]) => (
            <div className="detail-row" key={label}>
              <span>{label}</span>
              <strong className={`state-text ${colour}`}>
                {value ?? 'N/A'}
              </strong>
            </div>
          ))}
        </article>
      </section>
    </>
  )
}

function App() {
  const [activePage, setActivePage] = useState('Overview')
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [selected, setSelected] = useState('')
  const [selectedStream, setSelectedStream] = useState('')
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null)
  const [observations, setObservations] = useState<Observation[]>([])
  const [configuration, setConfiguration] = useState<AnalysisConfiguration>(defaults)
  const [online, setOnline] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    getHealth()
      .then(() => setOnline(true))
      .catch(() => setOnline(false))

    getDatasets()
      .then(data => {
        setDatasets(data)

        const preferred = data.find(
          item => item.name === 'icmp-recovery.jsonl'
        )

        setSelected(preferred?.name ?? data[0]?.name ?? '')
      })
      .catch(err => setError(err.message))
  }, [])

  useEffect(() => {
    if (!selected) return

    let active = true

    setLoading(true)
    setAnalysis(null)
    setObservations([])
    setError('')

    Promise.all([
      analyseDataset(
        selected,
        configuration.latency_threshold_ms,
        configuration.change_window,
        configuration.change_method,
      ),
      getObservations(selected),
    ])
      .then(([result, raw]) => {
        if (!active) return

        setAnalysis(result)
        setObservations(raw.observations)

        setSelectedStream(previous => {
          const exists = result.reliability.some(
            item => streamKey(item) === previous
          )

          return exists
            ? previous
            : result.reliability[0]
              ? streamKey(result.reliability[0])
              : ''
        })
      })
      .catch(err => {
        if (active) setError(err.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [selected, configuration, revision])

  const streams = analysis?.reliability ?? []

  const sameStream = (item: StreamIdentity) =>
    streamKey(item) === selectedStream

  const scopedObservations = observations.filter(sameStream)

  const scopedAnalysis: AnalysisResult | null = analysis
    ? {
        ...analysis,
        integrity: analysis.integrity.filter(sameStream),
        reliability: analysis.reliability.filter(sameStream),
        latency: analysis.latency.filter(sameStream),
        operational_states: analysis.operational_states.filter(sameStream),
        state_runs: analysis.state_runs.filter(sameStream),
        failure_summary: analysis.failure_summary.filter(sameStream),
        recoveries: analysis.recoveries.filter(sameStream),
        dependence: analysis.dependence.filter(sameStream),
        change_points: analysis.change_points.filter(sameStream),
      }
    : null

  function renderPage() {
    if (activePage === 'Configuration') {
      return (
        <Configuration
          configuration={configuration}
          loading={loading}
          onApply={setConfiguration}
        />
      )
    }

    if (!scopedAnalysis || !selectedStream || loading) {
      return null
    }

    switch (activePage) {
      case 'Overview':
        return (
          <Overview
            analysis={scopedAnalysis}
            observations={scopedObservations}
          />
        )

      case 'Latency':
        return (
          <Latency
            analysis={scopedAnalysis}
            observations={scopedObservations}
          />
        )

      case 'Reliability':
        return <Reliability analysis={scopedAnalysis} />

      case 'State analysis':
        return <StateAnalysis analysis={scopedAnalysis} />

      case 'Recovery':
        return <Recovery analysis={scopedAnalysis} />

      case 'Change detection':
        return <ChangeDetection analysis={scopedAnalysis} />

      case 'Dependence':
        return <Dependence analysis={scopedAnalysis} />

      case 'Observations':
        return (
          <Observations
            key={JSON.stringify([selected, selectedStream])}
            observations={scopedObservations}
          />
        )

      default:
        return null
    }
  }

  return (
    <div className="workspace">
      <aside className="sidebar">
        <div className="brand">
          <Activity size={28} />

          <div>
            <strong>NETRELIABILITY</strong>
            <span>Investigation workstation</span>
          </div>
        </div>

        <div className="nav-heading">WORKSPACE</div>

        <nav>
          {navigation.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={`nav-item ${activePage === label ? 'active' : ''}`}
              onClick={() => setActivePage(label)}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span className={`status-dot ${online ? 'online' : ''}`} />
          {online ? 'Engine connected' : 'Engine offline'}
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <div className="eyebrow">NETWORK INTELLIGENCE</div>

            <h1>
              {activePage === 'Overview'
                ? 'Reliability overview'
                : activePage}
            </h1>

            <p>Statistical network performance investigation</p>
          </div>

          <div className="dataset-control">
            <label htmlFor="dataset">Measurement dataset</label>

            <select
              id="dataset"
              value={selected}
              onChange={event => {
                setSelectedStream('')
                setSelected(event.target.value)
              }}
            >
              {datasets.map(dataset => (
                <option key={dataset.name} value={dataset.name}>
                  {dataset.name}
                </option>
              ))}
            </select>

            <label htmlFor="stream">Measurement stream</label>

            <select
              id="stream"
              value={selectedStream}
              disabled={loading || streams.length === 0}
              onChange={event => setSelectedStream(event.target.value)}
            >
              {streams.map(stream => (
                <option
                  key={streamKey(stream)}
                  value={streamKey(stream)}
                >
                  {stream.agent_id} · {stream.protocol} · {stream.destination} · {stream.stream_id}
                </option>
              ))}
            </select>

            <button
              className="secondary-button"
              disabled={loading || !selected}
              onClick={() => setRevision(value => value + 1)}
            >
              <RefreshCw size={14} />
              {' Reanalyse dataset'}
            </button>
          </div>
        </header>

        {loading && (
          <div className="notification">
            <RefreshCw className="spinner" size={18} />
            Statistical analysis in progress...
          </div>
        )}

        {error && (
          <div className="notification error">
            <AlertTriangle size={18} />
            {error}
          </div>
        )}

        {!selected && !loading && !error && (
          <div className="notification">
            No measurement dataset selected.
          </div>
        )}

        {renderPage()}
      </main>
    </div>
  )
}

export default App