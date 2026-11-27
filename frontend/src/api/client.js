import axios from 'axios';
import { config } from '../config';
import { authStorage, guestStorage } from './storage';

export class ApiError extends Error {
  constructor({ status, code, message, details, retryAfter }) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details || [];
    this.retryAfter = retryAfter;
  }
  /** Chuyển details [{field,message}] thành object { field: message } để gắn vào form */
  get fieldErrors() {
    return Object.fromEntries(this.details.filter((d) => d.field).map((d) => [d.field, d.message]));
  }
}

const DEFAULT_MSG = {
  0: 'Không kết nối được máy chủ. Kiểm tra mạng và thử lại.',
  400: 'Yêu cầu không hợp lệ.',
  401: 'Phiên đăng nhập đã hết hạn.',
  403: 'Bạn không có quyền thực hiện thao tác này.',
  404: 'Không tìm thấy dữ liệu.',
  409: 'Dữ liệu bị xung đột, vui lòng tải lại.',
  422: 'Dữ liệu nhập chưa hợp lệ.',
  429: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít giây.',
  500: 'Máy chủ gặp sự cố. Vui lòng thử lại sau.',
};

export const http = axios.create({
  baseURL: config.apiBaseUrl,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

if (config.useMock) {
  // Adapter giả lập được tách chunk riêng; khi VITE_USE_MOCK=false bundle không tải nó
  http.defaults.adapter = async (cfg) => (await import('../mock/adapter.js')).mockAdapter(cfg);
}

http.interceptors.request.use((req) => {
  const isPublic = req.url?.startsWith('/public');
  if (isPublic) {
    const g = guestStorage.get();
    if (g?.sessionToken) req.headers['X-Session-Token'] = g.sessionToken;
  } else {
    const a = authStorage.get();
    if (a?.accessToken) req.headers.Authorization = `Bearer ${a.accessToken}`;
  }
  return req;
});

let refreshing = null;
const listeners = new Set();
export const onAuthExpired = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

async function refreshToken() {
  const a = authStorage.get();
  if (!a?.refreshToken) throw new Error('no refresh token');
  const res = await http.post('/auth/refresh', { refreshToken: a.refreshToken }, { _skipAuthRetry: true });
  authStorage.set({ ...a, accessToken: res.accessToken, refreshToken: res.refreshToken || a.refreshToken });
  return res.accessToken;
}

http.interceptors.response.use(
  (res) => {
    const body = res.data;
    // Chuẩn phản hồi: { data, meta? }. Có meta => trả về cả hai (danh sách phân trang)
    if (body && typeof body === 'object' && 'data' in body) {
      return body.meta ? { data: body.data, meta: body.meta } : body.data;
    }
    return body;
  },
  async (error) => {
    const { config: req, response } = error;
    const status = response?.status ?? 0;
    const isPublic = req?.url?.startsWith('/public');

    if (status === 401 && !isPublic && !req._skipAuthRetry && !req._retried && !req.url.includes('/auth/login')) {
      try {
        refreshing = refreshing || refreshToken();
        const token = await refreshing;
        refreshing = null;
        req._retried = true;
        req.headers.Authorization = `Bearer ${token}`;
        return http(req);
      } catch {
        refreshing = null;
        authStorage.clear();
        listeners.forEach((fn) => fn());
      }
    }

    const err = response?.data?.error || {};
    throw new ApiError({
      status,
      code: err.code || (status ? `HTTP_${status}` : 'NETWORK_ERROR'),
      message: err.message || DEFAULT_MSG[status] || DEFAULT_MSG[500],
      details: err.details,
      retryAfter: Number(response?.headers?.['retry-after']) || undefined,
    });
  },
);
