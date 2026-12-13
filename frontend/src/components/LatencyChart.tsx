import ReactECharts from 'echarts-for-react'
import type { EChartsOption } from 'echarts'
import type { Observation, Recovery } from '../types/network'

interface Props {
  observations: Observation[]
  recoveries: Recovery[]
  threshold: number
}

export default function LatencyChart({
  observations,
  recoveries,
  threshold,
}: Props) {
  const option: EChartsOption = {
    backgroundColor: 'transparent',

    textStyle: {
      color: '#94a3b8',
    },

    tooltip: {
      trigger: 'axis',
      backgroundColor: '#111d2e',
      borderColor: '#334155',
      textStyle: { color: '#e2e8f0' },
      confine: true,
    },

    grid: {
      left: 65,
      right: 30,
      top: 40,
      bottom: 80,
    },

    xAxis: {
      type: 'category',
      name: 'Sequence ID',
      data: observations.map(o => String(o.seq_id)),
      axisLine: {
        lineStyle: { color: '#334155' },
      },
    },

    yAxis: {
      type: 'value',
      name: 'RTT (ms)',
      min: 0,
      splitLine: {
        lineStyle: { color: '#223047' },
      },
    },

    dataZoom: [
      { type: 'inside' },
      {
        type: 'slider',
        bottom: 15,
        borderColor: '#334155',
        fillerColor: '#38bdf822',
        textStyle: { color: '#94a3b8' },
      },
    ],

    series: [
      {
        name: 'Measured RTT',
        type: 'line',
        data: observations.map(o =>
          o.outcome === 'success' ? o.latency_ms : null
        ),
        connectNulls: false,
        showSymbol: true,
        symbolSize: 4,

        lineStyle: {
          color: '#38bdf8',
          width: 2,
        },

        itemStyle: {
          color: '#38bdf8',
        },

        markLine: {
          symbol: 'none',
          data: [
            {
              name: 'Latency threshold',
              yAxis: threshold,
              lineStyle: {
                color: '#fbbf24',
                type: 'dashed',
              },
            },
          ],
        },

        markPoint: {
          symbolSize: 42,
          itemStyle: {
            color: '#34d399',
          },
          data: recoveries.map(r => ({
            name: r.recovery_type,
            coord: [String(r.seq_id), r.latency_ms],
            value: 'R',
          })),
        },
      },
    ],
  }

  return (
    <ReactECharts
      option={option}
      style={{ height: 380, width: '100%' }}
      notMerge
    />
  )
}