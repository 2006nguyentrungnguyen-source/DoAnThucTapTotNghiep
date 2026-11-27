import { AxiosError } from 'axios';
import { handle } from './server';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Adapter axios: chuyển request sang "server" giả lập trong trình duyệt. */
export async function mockAdapter(cfg) {
  await sleep(120 + Math.random() * 230);
  const url = (cfg.url || '').replace(cfg.baseURL || '', '');
  let body = cfg.data;
  const rawBody = body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      /* noop */
    }
  }
  const headers = typeof cfg.headers?.toJSON === 'function' ? cfg.headers.toJSON() : { ...cfg.headers };
  const res = await handle({
    method: (cfg.method || 'get').toUpperCase(),
    url,
    params: cfg.params,
    body: body instanceof FormData ? {} : body,
    rawBody,
    headers,
  });
  const response = { data: res.data, status: res.status, statusText: String(res.status), headers: res.headers || {}, config: cfg, request: {} };
  if (res.status >= 400) {
    throw new AxiosError(res.data?.error?.message, String(res.status), cfg, {}, response);
  }
  return response;
}
