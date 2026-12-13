export interface Health { status: string; app_name: string; ai_provider: string; is_configured: boolean; database: string }
export interface Analysis { repo_id: string; repo_name: string; total_files: number; total_loc: number; total_chunks: number }
export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, options);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(typeof body?.detail === 'string' ? body.detail : `Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}
export const health = () => request<Health>('/api/status');
export const analyze = (repo_url: string) => request<Analysis>('/api/repo/ingest', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({repo_url})});
