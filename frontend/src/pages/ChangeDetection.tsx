import type { AnalysisResult } from '../types/network'

interface Props {
  analysis: AnalysisResult
}

export default function ChangeDetection({ analysis }: Props) {
  const stream = analysis.reliability[0]
  const config = analysis.configuration

  const sameStream = (item: {
    agent_id: string
    session_id: string
    stream_id: string
  }) =>
    item.agent_id === stream?.agent_id &&
    item.session_id === stream?.session_id &&
    item.stream_id === stream?.stream_id

  const points = analysis.change_points.filter(sameStream)
  const segments = analysis.dependence.filter(sameStream)

  const eligible = segments.filter(
    s => s.samples >= config.change_window * 2
  )

  return (
    <>
      <section className="metrics-grid">
        {[
          ['Detected changes', points.length],
          ['Latency increases', points.filter(p => p.direction === 'increase').length],
          ['Latency decreases', points.filter(p => p.direction === 'decrease').length],
          ['Eligible segments', eligible.length],
        ].map(([label, value]) => (
          <article className="metric-card" key={label}>
            <div className="metric-label">{label}</div>
            <div className="metric-value cyan">{value}</div>
          </article>
        ))}
      </section>

      <section className="panel">
        <h2>Detection configuration</h2>

        {[
          ['Detection method', config.change_method],
          ['Window size', config.change_window],
          ['Minimum consecutive samples', config.change_window * 2],
        ].map(([label, value]) => (
          <div className="detail-row" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </section>

      <section className="panel">
        <h2>Detected latency regime changes</h2>

        {eligible.length === 0 ? (
          <p>Insufficient consecutive measurements for change detection.</p>
        ) : points.length === 0 ? (
          <p>No change candidates detected in eligible segments.</p>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Sequence</th>
                  <th>Previous mean</th>
                  <th>New mean</th>
                  <th>Change</th>
                  <th>Direction</th>
                </tr>
              </thead>
              <tbody>
                {points.map(point => (
                  <tr key={`${point.segment_id}-${point.seq_id}`}>
                    <td>{point.seq_id}</td>
                    <td>{point.before_mean_ms.toFixed(2)} ms</td>
                    <td>{point.after_mean_ms.toFixed(2)} ms</td>
                    <td>{point.change_ms.toFixed(2)} ms</td>
                    <td className={
                      point.direction === 'increase'
                        ? 'state-text failed'
                        : 'state-text healthy'
                    }>
                      {point.direction}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Statistical limitations</h2>
        <p>
          Detected change points are statistical candidates,
          not confirmed infrastructure faults.
        </p>
        <p>
          Strong temporal autocorrelation can increase false
          alarms. Short segments may provide insufficient evidence.
        </p>
      </section>
    </>
  )
}