import type { AnalysisResult } from '../types/network'

interface Props {
  analysis: AnalysisResult
}

function format(value: number | null) {
  return value == null ? 'N/A' : value.toFixed(3)
}

export default function Dependence({ analysis }: Props) {
  const stream = analysis.reliability[0]

  const segments = analysis.dependence.filter(segment =>
    segment.agent_id === stream?.agent_id &&
    segment.session_id === stream?.session_id &&
    segment.stream_id === stream?.stream_id
  )

  return (
    <>
      <section className="metrics-grid">
        {[
          ['Continuous segments', segments.length],
          ['Latency samples', segments.reduce((n, s) => n + s.samples, 0)],
          ['Positive correlation', segments.filter(s =>
            s.lag1_autocorrelation != null &&
            s.lag1_autocorrelation > 0
          ).length],
          ['Verified stationary segments', segments.filter(s =>
            s.stationarity_verified
          ).length],
        ].map(([label, value]) => (
          <article className="metric-card" key={label}>
            <div className="metric-label">{label}</div>
            <div className="metric-value cyan">{value}</div>
          </article>
        ))}
      </section>

      <section className="panel">
        <h2>Temporal dependence inspector</h2>
        <p>Independent analysis of consecutive latency segments.</p>

        {segments.length === 0 && (
          <p>No successful latency segments available.</p>
        )}

        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Segment</th>
                <th>Start</th>
                <th>End</th>
                <th>Samples</th>
                <th>Lag-1 ACF</th>
                <th>Estimated ESS</th>
                <th>ESS ratio</th>
              </tr>
            </thead>
            <tbody>
              {segments.map(s => (
                <tr key={s.segment_id}>
                  <td>{s.segment_id}</td>
                  <td>{s.start_seq}</td>
                  <td>{s.end_seq}</td>
                  <td>{s.samples}</td>
                  <td>{format(s.lag1_autocorrelation)}</td>
                  <td>{format(s.effective_sample_size)}</td>
                  <td>
                    {s.effective_sample_size_pct == null
                      ? 'N/A'
                      : `${s.effective_sample_size_pct.toFixed(2)}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>Autocorrelation by segment</h2>

        {segments.map(s => (
          <div key={s.segment_id} style={{ marginTop: 24 }}>
            <div className="detail-row">
              <span>Segment {s.segment_id}</span>
              <strong>{format(s.lag1_autocorrelation)}</strong>
            </div>

            {s.lag1_autocorrelation !== null && (
              <div style={{
                position: 'relative',
                height: 12,
                background: '#223047',
                borderRadius: 4,
                marginTop: 12,
              }}>
                <div style={{
                  position: 'absolute',
                  left: '50%',
                  width: 1,
                  height: '100%',
                  background: '#94a3b8',
                }} />

                <div style={{
                  position: 'absolute',
                  left: `${50 + Math.min(0, s.lag1_autocorrelation) * 50}%`,
                  width: `${Math.abs(s.lag1_autocorrelation) * 50}%`,
                  height: '100%',
                  background: s.lag1_autocorrelation >= 0
                    ? '#38bdf8'
                    : '#d99b37',
                  borderRadius: 3,
                }} />
              </div>
            )}

            <div className="detail-row">
              <span>-1</span>
              <span>0</span>
              <span>+1</span>
            </div>
          </div>
        ))}
      </section>

      <section className="panel">
        <h2>Statistical interpretation</h2>
        <p>
          Positive autocorrelation can reduce the effective
          information available for mean estimation.
          Negative autocorrelation may increase it.
        </p>
        <p>
          Effective sample sizes use an AR(1) approximation.
          Stationarity has not been independently verified.
          These estimates are not formal confidence guarantees.
        </p>
      </section>
    </>
  )
}