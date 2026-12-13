import type { AnalysisResult } from '../types/network'

interface Props {
  analysis: AnalysisResult
}

export default function StateAnalysis({ analysis }: Props) {
  const summary = analysis.failure_summary[0]

  if (!summary) return <p>No state data available.</p>

  const runs = analysis.state_runs.filter(run =>
    run.agent_id === summary.agent_id &&
    run.session_id === summary.session_id &&
    run.stream_id === summary.stream_id
  )

  return (
    <>
      <section className="metrics-grid">
        {[
          ['Failure runs', summary.failure_runs],
          ['Degraded runs', summary.degraded_runs],
          ['Longest failure', `${summary.longest_failure_slots} slots`],
          ['Failure span', `${summary.longest_failure_span_ms} ms`],
        ].map(([label, value]) => (
          <article className="metric-card" key={label}>
            <div className="metric-label">{label}</div>
            <div className="metric-value cyan">{value}</div>
          </article>
        ))}
      </section>

      <section className="panel">
        <h2>Operational state timeline</h2>
        <p>Consecutive scheduled measurement states</p>

        <div className="state-timeline">
          {runs.map(run => (
            <div
              key={run.run_id}
              className={`state-block ${run.state.toLowerCase()}`}
              style={{ flex: run.slots }}
              title={`${run.state}: ${run.start_seq}–${run.end_seq}`}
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
        <h2>State run inspector</h2>

        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Run ID</th>
                <th>State</th>
                <th>Start sequence</th>
                <th>End sequence</th>
                <th>Slots</th>
                <th>Scheduled span</th>
              </tr>
            </thead>
            <tbody>
              {runs.map(run => (
                <tr key={run.run_id}>
                  <td>{run.run_id}</td>
                  <td className={`state-text ${run.state.toLowerCase()}`}>
                    {run.state}
                  </td>
                  <td>{run.start_seq}</td>
                  <td>{run.end_seq}</td>
                  <td>{run.slots}</td>
                  <td>{run.scheduled_span_ms} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p>
          Scheduled spans describe measurement intervals,
          not confirmed continuous outage durations.
        </p>
      </section>
    </>
  )
}