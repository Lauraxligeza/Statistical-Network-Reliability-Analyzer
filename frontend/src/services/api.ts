import type {
  Dataset,
  AnalysisResult,
  ObservationResponse,
  ChangeMethod,
} from '../types/network'

async function request<T>(path: string): Promise<T> {
  const response = await fetch(path)

  if (!response.ok) {
    const error = await response.json().catch(() => null)

    throw new Error(
      typeof error?.detail === 'string'
        ? error.detail
        : `Request failed: ${response.status}`
    )
  }

  return response.json() as Promise<T>
}

export function getHealth() {
  return request<{ status: string; version: string }>(
    '/api/health'
  )
}

export function getDatasets() {
  return request<Dataset[]>('/api/datasets')
}

export function getObservations(filename: string) {
  return request<ObservationResponse>(
    `/api/observations/${encodeURIComponent(filename)}`
  )
}

export function analyseDataset(
  filename: string,
  latencyThreshold = 50,
  changeWindow = 100,
  changeMethod: ChangeMethod = 'statistical'
) {
  const params = new URLSearchParams({
    latency_threshold: String(latencyThreshold),
    change_window: String(changeWindow),
    change_method: changeMethod,
  })

  return request<AnalysisResult>(
    `/api/analyse/${encodeURIComponent(filename)}?${params}`
  )
}