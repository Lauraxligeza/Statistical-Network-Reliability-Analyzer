import type { AnalysisResult } from '../types/network'

interface Props {
  analysis: AnalysisResult
}

export default function Recovery({ analysis }: Props) {
  const stream = analysis.reliability[0]

  const events = analysis.recoveries.filter(event =>
    event.agent_id === stream?.agent_id &&
    event.session_id === stream?.session_id &&
    event.stream_id === stream?.stream_id
  )

  const full = events.filter(
    e => e.recovery_type === 'full_recovery'
  ).length

  const partial = events.filter(
    e => e.recovery_type === 'partial_recovery'
  ).length

  const performance = events.filter(
    e => e.recovery_type === 'performance_recovery'
  ).length

  return (
    <>
      <section className="metrics-grid">
        {[
          ['Total recoveries', events.length],
          ['Full recoveries', full],
          ['Partial recoveries', partial],
          ['Performance recoveries', performance],
        ].map(([label, value]) => (
          <article className="metric-card" key={label}>
            <div className="metric-label">{label}</div>
            <div className="metric-value green">{value}</div>
          </article>
        ))}
      </section>

      <section className="panel">
        <h2>Recovery event inspector</h2>
        <p>Observed transitions between consecutive measurements.</p>

        {events.length === 0 ? (
          <p>No adjacent recovery events detected.</p>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Sequence</th>
                  <th>Previous state</th>
                  <th>Recovered state</th>
                  <th>Recovery type</th>
                  <th>RTT</th>
                </tr>
              </thead>
              <tbody>
                {events.map(event => (
                  <tr key={event.seq_id}>
                    <td>{event.seq_id}</td>
                    <td className={`state-text ${event.previous_state.toLowerCase()}`}>
                      {event.previous_state}
                    </td>
                    <td className={`state-text ${event.state.toLowerCase()}`}>
                      {event.state}
                    </td>
                    <td>{event.recovery_type.replace(/_/g, ' ')}</td>
                    <td>{event.latency_ms.toFixed(2)} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Recovery classification</h2>

        {[
          ['Full recovery', 'FAILED → HEALTHY'],
          ['Partial recovery', 'FAILED → DEGRADED'],
          ['Performance recovery', 'DEGRADED → HEALTHY'],
        ].map(([label, value]) => (
          <div className="detail-row" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}

        <p>
          Recovery events do not establish exact recovery
          times or guarantee sustained network stability.
        </p>
      </section>
    </>
  )
}