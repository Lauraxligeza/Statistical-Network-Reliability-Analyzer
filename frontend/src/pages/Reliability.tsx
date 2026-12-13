import type { AnalysisResult } from '../types/network'

interface Props {
  analysis: AnalysisResult
}

function percentage(value: number | null | undefined) {
  return value == null ? 'N/A' : `${(value * 100).toFixed(2)}%`
}

export default function Reliability({ analysis }: Props) {
  const r = analysis.reliability[0]

  if (!r) return <p>No reliability data available.</p>

  const outcomes = [
    ['Successful', r.successful, '#34d399'],
    ['Timeouts', r.timeouts, '#f87171'],
    ['Refused', r.refused, '#f87171'],
    ['Unreachable', r.unreachable, '#f87171'],
    ['Invalid responses', r.invalid_responses, '#fbbf24'],
    ['Measurement errors', r.measurement_errors, '#94a3b8'],
    ['Scheduler misses', r.scheduler_missed, '#64748b'],
  ] as const

  return (
    <>
      <section className="metrics-grid">
        {[
          ['Observed success', percentage(r.observed_success_rate)],
          ['Measurement coverage', percentage(r.measurement_coverage)],
          ['Lower success bound', percentage(r.success_lower_bound)],
          ['Upper success bound', percentage(r.success_upper_bound)],
        ].map(([label, value]) => (
          <article className="metric-card" key={label}>
            <div className="metric-label">{label}</div>
            <div className="metric-value cyan">{value}</div>
          </article>
        ))}
      </section>

      <section className="panel">
        <h2>Measurement outcome distribution</h2>
        <p>Distribution across all recorded measurement slots.</p>

        {outcomes.map(([label, count, colour]) => (
          <div key={label} style={{ marginTop: 22 }}>
            <div className="detail-row">
              <span>{label}</span>
              <strong>
                {count} / {r.scheduled} ·{' '}
                {percentage(count / r.scheduled)}
              </strong>
            </div>

            <div style={{
              height: 8,
              background: '#223047',
              borderRadius: 4,
              marginTop: 10,
            }}>
              <div style={{
                height: '100%',
                width: `${count / r.scheduled * 100}%`,
                background: colour,
                borderRadius: 4,
              }} />
            </div>
          </div>
        ))}
      </section>

      <section className="panel">
        <h2>Measurement accounting</h2>

        {[
          ['Scheduled slots', r.scheduled],
          ['Executed probes', r.executed],
          ['Valid measurements', r.valid_measurements],
          ['Unknown outcomes', r.scheduler_missed + r.measurement_errors],
        ].map(([label, value]) => (
          <div className="detail-row" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </section>

      <section className="panel">
        <h2>Interpretation and uncertainty</h2>
        <p>
          Observed success is calculated from valid measurements.
          Coverage indicates how much of the recorded schedule
          was successfully measured.
        </p>
        <p>
          Success bounds account for unknown outcomes.
          They are not statistical confidence intervals
          or guarantees of continuous network availability.
        </p>
      </section>
    </>
  )
}