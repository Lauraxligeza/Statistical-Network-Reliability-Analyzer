import { useState } from 'react'
import { Search } from 'lucide-react'
import type { Observation } from '../types/network'

interface Props {
  observations: Observation[]
}

export default function Observations({ observations }: Props) {
  const [search, setSearch] = useState('')
  const [outcome, setOutcome] = useState('all')
  const [selected, setSelected] = useState<Observation | null>(null)

  const filtered = observations.filter(o => {
    const matchesOutcome =
      outcome === 'all' || o.outcome === outcome

    const matchesSearch = [
      o.seq_id,
      o.destination,
      o.protocol,
      o.outcome,
      o.observation_id,
      o.missed_reason,
    ].some(value =>
      String(value ?? '').toLowerCase().includes(search.toLowerCase())
    )

    return matchesOutcome && matchesSearch
  })

  return (
    <>
      <section className="panel">
        <h2>Measurement inspector</h2>
        <p>Search, filter and inspect individual network observations.</p>

        <div className="filter-toolbar">
          <div className="search-field">
            <Search size={17} />
            <input
              placeholder="Search observations..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <select
            value={outcome}
            onChange={e => setOutcome(e.target.value)}
          >
            <option value="all">All outcomes</option>
            {[
              'success',
              'timeout',
              'refused',
              'unreachable',
              'invalid_response',
              'measurement_error',
              'scheduler_missed',
            ].map(value => (
              <option key={value} value={value}>
                {value.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>

        <p>
          Showing {filtered.length} of {observations.length} observations
        </p>

        <div className="table-container observation-table">
          <table className="data-table">
            <thead>
              <tr>
                <th>Sequence</th>
                <th>Destination</th>
                <th>Protocol</th>
                <th>Outcome</th>
                <th>RTT</th>
                <th>Duration</th>
                <th>Scheduling delay</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map(o => (
                <tr
                  key={o.observation_id}
                  onClick={() => setSelected(o)}
                  className={
                    selected?.observation_id === o.observation_id
                      ? 'selected-row'
                      : ''
                  }
                  style={{ cursor: 'pointer' }}
                >
                  <td>{o.seq_id}</td>
                  <td>{o.destination}</td>
                  <td>{o.protocol.toUpperCase()}</td>
                  <td className={`state-text ${
                    o.outcome === 'success'
                      ? 'healthy'
                      : ['scheduler_missed', 'measurement_error'].includes(o.outcome)
                        ? 'unknown'
                        : 'failed'
                  }`}>
                    {o.outcome}
                  </td>
                  <td>{o.latency_ms?.toFixed(2) ?? 'N/A'}</td>
                  <td>{o.duration_ms?.toFixed(2) ?? 'N/A'}</td>
                  <td>{o.scheduling_delay_ms?.toFixed(3) ?? 'N/A'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p>All timing values are expressed in milliseconds.</p>
      </section>

      {selected && (
        <section className="panel">
          <h2>Observation details — #{selected.seq_id}</h2>

          {Object.entries(selected).map(([key, value]) => (
            <div className="detail-row" key={key}>
              <span>{key.replace(/_/g, ' ')}</span>
              <strong>{value == null ? 'N/A' : String(value)}</strong>
            </div>
          ))}

          <h2 style={{ marginTop: 24 }}>Raw JSON record</h2>

          <pre className="raw-json">
            {JSON.stringify(selected, null, 2)}
          </pre>
        </section>
      )}
    </>
  )
}