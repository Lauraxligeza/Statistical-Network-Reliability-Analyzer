import LatencyChart from '../components/LatencyChart'

import type {
  AnalysisResult,
  Observation,
} from '../types/network'

interface Props {
  analysis: AnalysisResult
  observations: Observation[]
}

function format(value: number | null | undefined) {
  return value == null ? 'N/A' : `${value.toFixed(2)} ms`
}

export default function Latency({
  analysis,
  observations,
}: Props) {
  const latency = analysis.latency[0]

  const metrics = [
    ['Mean RTT', latency?.mean_ms],
    ['Median RTT', latency?.median_ms],
    ['Minimum RTT', latency?.minimum_ms],
    ['Maximum RTT', latency?.maximum_ms],
    ['Standard deviation', latency?.sd_ms],
    ['Median absolute deviation', latency?.mad_ms],
    ['P95 latency', latency?.p95_ms],
    ['P99 latency', latency?.p99_ms],
  ] as const

  const sameStream = (item: {
    agent_id: string
    session_id: string
    stream_id: string
  }) =>
    item.agent_id === latency?.agent_id &&
    item.session_id === latency?.session_id &&
    item.stream_id === latency?.stream_id

  return (
    <>
      <section className="metrics-grid">
        {metrics.map(([label, value]) => (
          <article className="metric-card" key={label}>
            <div className="metric-label">{label}</div>
            <div className="metric-value cyan">
              {format(value)}
            </div>
            <div className="metric-description">
              Successful measurements only
            </div>
          </article>
        ))}
      </section>

      <section className="panel">
        <h2>Round-trip latency investigation</h2>
        <p>Zoom and inspect individual measurements.</p>

        <LatencyChart
          observations={observations.filter(sameStream)}
          recoveries={analysis.recoveries.filter(sameStream)}
          threshold={analysis.configuration.latency_threshold_ms}
        />
      </section>

      <section className="panel">
        <h2>Statistical support</h2>

        {[
          ['Valid RTT samples', latency?.samples],
          ['P95 support', latency?.p95_support],
          ['P99 support', latency?.p99_support],
          ['Interquartile range', format(latency?.iqr_ms)],
        ].map(([label, value]) => (
          <div className="detail-row" key={label}>
            <span>{label}</span>
            <strong>{value ?? 'N/A'}</strong>
          </div>
        ))}

        <p>
          Quantile support indicators are heuristic and
          do not represent formal confidence intervals.
        </p>
      </section>
    </>
  )
}
