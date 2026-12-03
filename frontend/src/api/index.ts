const API_BASE = '/api';

export interface LogEntry {
  id: string;
  timestamp: string;
  direction: 'IN' | 'OUT';
  protocol: 'HTTP' | 'TCP' | 'WEBSERVICE' | 'MQ' | 'DB';
  sourceTarget: string;
  summary: string;
  detail: string;
  duration?: number;
  status: 'SUCCESS' | 'FAILURE';
}

export interface HttpResult {
  statusCode: number;
  statusMessage: string;
  headers: Record<string, string>;
  body: string;
  responseSize: number;
  duration: number;
}

export interface TcpResult {
  message: string;
  hexDump: string;
  encoding: string;
  duration: number;
}

export const api = {
  http: {
    send: (data: any) =>
      fetch(`${API_BASE}/http/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }).then(r => r.json()),
  },
  tcp: {
    send: (data: any) =>
      fetch(`${API_BASE}/tcp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }).then(r => r.json()),
  },
  webservice: {
    parseWsdl: (wsdlUrl: string) =>
      fetch(`${API_BASE}/webservice/parse-wsdl`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wsdlUrl }),
      }).then(r => r.json()),
    send: (data: any) =>
      fetch(`${API_BASE}/webservice/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }).then(r => r.json()),
    generateTemplate: (operation: string, wsdlContent: string) =>
      fetch(`${API_BASE}/webservice/generate-template`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operation, wsdlContent }),
      }).then(r => r.json()),
  },
  mq: {
    publish: (data: any) =>
      fetch(`${API_BASE}/mq/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }).then(r => r.json()),
  },
  database: {
    execute: (data: any) =>
      fetch(`${API_BASE}/database/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }).then(r => r.json()),
  },
  log: {
    get: (page = 0, size = 50, protocol?: string, keyword?: string) => {
      const params = new URLSearchParams({ page: String(page), size: String(size) });
      if (protocol) params.append('protocol', protocol);
      if (keyword) params.append('keyword', keyword);
      return fetch(`${API_BASE}/log?${params}`).then(r => r.json());
    },
    clear: () =>
      fetch(`${API_BASE}/log/clear`, { method: 'DELETE' }).then(r => r.json()),
  },
  storage: {
    save: (category: string, key: string, data: any) =>
      fetch(`${API_BASE}/storage/${category}/${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }).then(r => r.json()),
    load: (category: string, key: string) =>
      fetch(`${API_BASE}/storage/${category}/${key}`).then(r => r.json()),
    loadAll: (category: string) =>
      fetch(`${API_BASE}/storage/${category}`).then(r => r.json()),
    delete: (category: string, key: string) =>
      fetch(`${API_BASE}/storage/${category}/${key}`, { method: 'DELETE' }).then(r => r.json()),
    keys: (category: string) =>
      fetch(`${API_BASE}/storage/keys/${category}`).then(r => r.json()),
  },
};

export const localPersistence = {
  save(key: string, data: any) {
    try {
      localStorage.setItem(`esb_${key}`, JSON.stringify(data));
    } catch {}
  },
  load(key: string) {
    try {
      const raw = localStorage.getItem(`esb_${key}`);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },
  remove(key: string) {
    try { localStorage.removeItem(`esb_${key}`); } catch {}
  },
};
