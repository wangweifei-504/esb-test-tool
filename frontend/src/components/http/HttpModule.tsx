import { useEffect, useState } from "react";
import { loadFromBackend, saveConfig, saveToBackend, loadSavedConfig } from "@/lib/usePersistence";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Send, Plus, Trash2, ChevronDown, ChevronRight, Loader2, Save } from "lucide-react";
import { api, HttpResult } from "@/api";

const METHODS = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];
const BODY_TYPES = ['none', 'form-data', 'x-www-form-urlencoded', 'raw', 'binary'];

interface KeyValue {
  key: string;
  value: string;
}

export function HttpModule() {
  const [method, setMethod] = useState('POST');
  const [url, setUrl] = useState('http://localhost:8101/api/test');
  const [headers, setHeaders] = useState<KeyValue[]>([{ key: 'Content-Type', value: 'application/json' }]);
  const [queryParams, setQueryParams] = useState<KeyValue[]>([]);
  const [bodyType, setBodyType] = useState('raw');
  const [body, setBody] = useState('{\n  "key": "value"\n}');
  const [timeout, setTimeout_] = useState('30000');
  const [result, setResult] = useState<HttpResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');

  // On mount: load from backend config file, fallback to localStorage
  useEffect(() => {
    loadFromBackend('http_client_config').then(saved => {
      if (saved) {
        setMethod(saved.method || 'POST');
        setUrl(saved.url || 'http://localhost:8101/api/test');
        setHeaders(saved.headers || [{ key: 'Content-Type', value: 'application/json' }]);
        setQueryParams(saved.queryParams || []);
        setBodyType(saved.bodyType || 'raw');
        setBody(saved.body || '');
        if (saved.timeout) setTimeout_(saved.timeout);
      }
    });
  }, []);

  // Auto-save to localStorage as cache
  useEffect(() => {
    saveConfig('http_client_config', { method, url, headers, queryParams, bodyType, body, timeout });
  }, [method, url, headers, queryParams, bodyType, body, timeout]);

  const [showHeaders, setShowHeaders] = useState(true);
  const [showQueryParams, setShowQueryParams] = useState(false);

  const addHeader = () => setHeaders([...headers, { key: '', value: '' }]);
  const removeHeader = (i: number) => setHeaders(headers.filter((_, idx) => idx !== i));
  const updateHeader = (i: number, field: 'key' | 'value', val: string) => {
    const next = [...headers];
    next[i] = { ...next[i], [field]: val };
    setHeaders(next);
  };

  const addQueryParam = () => setQueryParams([...queryParams, { key: '', value: '' }]);
  const removeQueryParam = (i: number) => setQueryParams(queryParams.filter((_, idx) => idx !== i));
  const updateQueryParam = (i: number, field: 'key' | 'value', val: string) => {
    const next = [...queryParams];
    next[i] = { ...next[i], [field]: val };
    setQueryParams(next);
  };

  const handleSaveConfig = async () => {
    setSaveStatus('saving');
    const data = { method, url, headers, queryParams, bodyType, body, timeout };
    const ok = await saveToBackend('http_client_config', data);
    setSaveStatus(ok ? 'saved' : 'error');
    setTimeout(() => setSaveStatus(''), 2500);
  };

  const handleSend = async () => {
    setLoading(true);
    try {
      const headersMap: Record<string, string> = {};
      headers.forEach(h => { if (h.key) headersMap[h.key] = h.value; });
      const paramsMap: Record<string, string> = {};
      queryParams.forEach(q => { if (q.key) paramsMap[q.key] = q.value; });

      const res = await api.http.send({
        method, url, headers: headersMap, queryParams: paramsMap,
        bodyType, body: bodyType !== 'none' ? body : undefined, timeout: parseInt(timeout) || 30000,
      });
      if (res.success) setResult(res.data);
      else alert('Request failed: ' + res.error);
    } catch (e: any) {
      alert('Error: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  const formatBody = () => {
    try { setBody(JSON.stringify(JSON.parse(body), null, 2)); } catch {}
  };

  const statusColor = saveStatus === 'saved' ? 'text-success' 
    : saveStatus === 'error' ? 'text-destructive' 
    : 'text-info';

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Header with title and save config button */}
      <div className="flex items-center justify-between p-3 border-b border-border bg-card/30">
        <h2 className="text-sm font-semibold text-foreground">HTTP 客户端</h2>
        <div className="flex items-center gap-2">
          {saveStatus && (
            <span className={`text-xs ${statusColor} transition-opacity`}>
              {saveStatus === 'saving' ? '保存中...' : saveStatus === 'saved' ? '✔ 已保存' : '✗ 保存失败'}
            </span>
          )}
          <button onClick={handleSaveConfig} disabled={saveStatus === 'saving'}
            className="flex items-center gap-1 text-xs px-3 py-1.5 rounded border border-border hover:bg-accent/50 text-foreground transition-colors disabled:opacity-50">
            <Save className="w-3 h-3" />
            保存配置
          </button>
        </div>
      </div>
      {/* Request bar */}
      <div className="flex gap-2 p-3 border-b border-border">
        <select value={method} onChange={e => setMethod(e.target.value)} className="input-field w-28">
          {METHODS.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
        <input value={url} onChange={e => setUrl(e.target.value)} className="input-field flex-1" placeholder="Enter URL..." />
        <input value={timeout} onChange={e => setTimeout_(e.target.value)} className="input-field w-20 text-xs" type="number" placeholder="超时ms" title="超时时间(毫秒)" />
        <Button onClick={handleSend} disabled={loading} className="btn-primary">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span className="ml-2">发送</span>
        </Button>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Request panel */}
        <div className="w-1/2 border-r border-border flex flex-col overflow-hidden">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">请求配置</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto space-y-4 px-4 pb-4">
            {/* Query Params */}
            <div>
              <button onClick={() => setShowQueryParams(!showQueryParams)} className="flex items-center gap-2 text-sm font-medium text-foreground mb-2">
                {showQueryParams ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                Query Parameters
              </button>
              {showQueryParams && (
                <div className="space-y-1">
                  {queryParams.map((q, i) => (
                    <div key={i} className="flex gap-1">
                      <input value={q.key} onChange={e => updateQueryParam(i, 'key', e.target.value)} className="input-field flex-1" placeholder="Key" />
                      <input value={q.value} onChange={e => updateQueryParam(i, 'value', e.target.value)} className="input-field flex-1" placeholder="Value" />
                      <button onClick={() => removeQueryParam(i)} className="text-destructive hover:text-destructive/80"><Trash2 className="w-3 h-3" /></button>
                    </div>
                  ))}
                  <button onClick={addQueryParam} className="text-xs text-primary hover:underline">+ 添加参数</button>
                </div>
              )}
            </div>

            {/* Headers */}
            <div>
              <button onClick={() => setShowHeaders(!showHeaders)} className="flex items-center gap-2 text-sm font-medium text-foreground mb-2">
                {showHeaders ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                Headers ({headers.length})
              </button>
              {showHeaders && (
                <div className="space-y-1">
                  {headers.map((h, i) => (
                    <div key={i} className="flex gap-1">
                      <input value={h.key} onChange={e => updateHeader(i, 'key', e.target.value)} className="input-field flex-1" placeholder="Key" />
                      <input value={h.value} onChange={e => updateHeader(i, 'value', e.target.value)} className="input-field flex-1" placeholder="Value" />
                      <button onClick={() => removeHeader(i)} className="text-destructive hover:text-destructive/80"><Trash2 className="w-3 h-3" /></button>
                    </div>
                  ))}
                  <button onClick={addHeader} className="text-xs text-primary hover:underline">+ 添加Header</button>
                </div>
              )}
            </div>

            {/* Body */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-foreground">Body</span>
                <select value={bodyType} onChange={e => setBodyType(e.target.value)} className="input-field w-40">
                  {BODY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              {bodyType !== 'none' && (
                <div className="relative">
                  <textarea
                    value={body}
                    onChange={e => setBody(e.target.value)}
                    className="input-field w-full h-48 resize-none font-mono text-xs"
                    placeholder={bodyType === 'raw' ? '{"key": "value"}' : 'Enter body...'}
                  />
                  {bodyType === 'raw' && (
                    <button onClick={formatBody} className="absolute top-2 right-2 text-xs text-primary hover:underline">格式化</button>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </div>

        {/* Response panel */}
        <div className="w-1/2 flex flex-col overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">响应</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto px-4 pb-4">
            {result ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className={`badge ${result.statusCode < 400 ? 'badge-success' : 'badge-danger'}`}>
                    {result.statusCode} {result.statusMessage}
                  </span>
                  <span className="text-xs text-muted-foreground">{result.duration}ms</span>
                  <span className="text-xs text-muted-foreground">{(result.responseSize / 1024).toFixed(2)} KB</span>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Response Headers</p>
                  <pre className="bg-background/50 rounded p-2 text-xs text-muted-foreground overflow-auto max-h-32">
                    {JSON.stringify(result.headers, null, 2)}
                  </pre>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Response Body</p>
                  <pre className="bg-background/50 rounded p-3 text-xs text-foreground overflow-auto max-h-64 whitespace-pre-wrap break-all">
                    {result.body}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                点击"发送"按钮查看响应
              </div>
            )}
          </CardContent>
        </div>
      </div>
    </div>
  );
}
