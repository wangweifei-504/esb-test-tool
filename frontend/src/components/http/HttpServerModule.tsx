import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Play, Square, Loader2, Plus, Trash2 } from "lucide-react";
import { loadFromBackend, saveConfig, saveToBackend, loadSavedConfig } from "@/lib/usePersistence";

const API_BASE = '/api';

export function HttpServerModule() {
  const [port, setPort] = useState('8081');
  const [responseContent, setResponseContent] = useState('{\n  "status": "success",\n  "message": "Hello from HTTP Server"\n}');
  const [statusCode, setStatusCode] = useState('200');
  const [headers, setHeaders] = useState<{key: string, value: string}[]>([{ key: 'Content-Type', value: 'application/json' }]);
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const [requests, setRequests] = useState<any[]>([]);

  // Persistence: load saved config and check server status on mount
  useEffect(() => {
    loadFromBackend('http_server_config').then(saved => {
      if (saved) {
        setPort(saved.port || '8081');
        setResponseContent(saved.responseContent || '{"status":"ok"}');
        setStatusCode(saved.statusCode || '200');
        setHeaders(saved.headers || [{ key: 'Content-Type', value: 'application/json' }]);
      }
    });
    fetch(`${API_BASE}/http-server/status`).then(r => r.json()).then(d => {
      setRunning(d.running === true);
    }).catch(() => {});
  }, []);

  // Persistence: save config on changes (localStorage cache)
  useEffect(() => {
    saveConfig('http_server_config', { port, responseContent, statusCode, headers });
  }, [port, responseContent, statusCode, headers]);

  // Polling: fetch received requests
  useEffect(() => {
    if (!running) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE}/http-server/requests`);
        const data = await res.json();
        if (data.success) setRequests(data.data || []);
      } catch {}
    }, 3000);
    return () => clearInterval(interval);
  }, [running]);

  const addHeader = () => setHeaders([...headers, { key: '', value: '' }]);
  const removeHeader = (i: number) => setHeaders(headers.filter((_, idx) => idx !== i));
  const updateHeader = (i: number, field: 'key' | 'value', val: string) => {
    const next = [...headers];
    next[i] = { ...next[i], [field]: val };
    setHeaders(next);
  };

  const handleSaveConfig = async () => {
    setSaveStatus('saving');
    const data = { port, responseContent, statusCode, headers };
    const ok = await saveToBackend('http_server_config', data);
    setSaveStatus(ok ? 'saved' : 'error');
    setTimeout(() => setSaveStatus(''), 2500);
  };

  const handleStart = async () => {
    setLoading(true);
    try {
      const headersMap: Record<string, string> = {};
      headers.forEach(h => { if (h.key) headersMap[h.key] = h.value; });

      const res = await fetch(`${API_BASE}/http-server/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          port: parseInt(port) || 8081,
          responseContent,
          statusCode: parseInt(statusCode) || 200,
          headers: headersMap,
        }),
      });
      const data = await res.json();
      if (data.success) setRunning(true);
      else alert('启动失败: ' + data.error);
    } catch (e: any) {
      alert('错误: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStop = async () => {
    await fetch(`${API_BASE}/http-server/stop`, { method: 'POST' });
    setRunning(false);
  };

  const formatJson = () => {
    try { setResponseContent(JSON.stringify(JSON.parse(responseContent), null, 2)); } catch {}
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">HTTP 服务端</h2>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2">
            {saveStatus && (
              <span className={`text-xs ${saveStatus === 'saved' ? 'text-success' : saveStatus === 'error' ? 'text-destructive' : 'text-info'}`}>
                {saveStatus === 'saving' ? '保存中...' : saveStatus === 'saved' ? '✔ 已保存' : '✗ 保存失败'}
              </span>
            )}
            <button onClick={handleSaveConfig} disabled={saveStatus === 'saving'}
              className="flex items-center gap-1 text-xs px-3 py-1.5 rounded border border-border hover:bg-accent/50 text-foreground transition-colors disabled:opacity-50">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
              保存配置
            </button>
          </div>
          {running ? (
            <span className="badge badge-success flex items-center gap-1">
              <span className="w-2 h-2 bg-success rounded-full animate-pulse-dot"></span>
              运行中
            </span>
          ) : (
            <span className="badge badge-warning">已停止</span>
          )}
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <div className="w-1/2 border-r border-border flex flex-col overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">服务配置</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto space-y-4 px-4 pb-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">监听端口</label>
                <input value={port} onChange={e => setPort(e.target.value)} className="input-field w-full" type="number" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">状态码</label>
                <input value={statusCode} onChange={e => setStatusCode(e.target.value)} className="input-field w-full" type="number" />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-muted-foreground">响应 Headers</label>
                <button onClick={addHeader} className="text-xs text-primary hover:underline flex items-center gap-1">
                  <Plus className="w-3 h-3" />添加
                </button>
              </div>
              {headers.map((h, i) => (
                <div key={i} className="flex gap-1 mb-1">
                  <input value={h.key} onChange={e => updateHeader(i, 'key', e.target.value)} className="input-field flex-1" placeholder="Key" />
                  <input value={h.value} onChange={e => updateHeader(i, 'value', e.target.value)} className="input-field flex-1" placeholder="Value" />
                  <button onClick={() => removeHeader(i)} className="text-destructive hover:text-destructive/80">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-muted-foreground">响应内容</label>
                <button onClick={formatJson} className="text-xs text-primary hover:underline">格式化 JSON</button>
              </div>
              <textarea
                value={responseContent}
                onChange={e => setResponseContent(e.target.value)}
                className="input-field w-full h-48 resize-none font-mono text-xs"
                placeholder="响应报文内容..."
              />
            </div>

            <div className="flex gap-2">
              {!running ? (
                <Button onClick={handleStart} disabled={loading} className="btn-primary flex-1">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                  <span className="ml-2">启动服务</span>
                </Button>
              ) : (
                <Button onClick={handleStop} variant="destructive" className="flex-1">
                  <Square className="w-4 h-4" />
                  <span className="ml-2">停止服务</span>
                </Button>
              )}
            </div>
          </CardContent>
        </div>

        <div className="w-1/2 flex flex-col overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">接收请求 {running && requests.length > 0 && <span className="text-xs text-muted-foreground">({requests.length})</span>}</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto px-4 pb-4">
            {!running ? (
              <div className="space-y-3 text-xs text-muted-foreground">
                <p>1. 配置监听端口（如 8081）</p>
                <p>2. 设置响应状态码（如 200, 404, 500）</p>
                <p>3. 添加响应 Headers（Content-Type 等）</p>
                <p>4. 编写响应报文内容（支持 JSON/XML/文本）</p>
                <p>5. 点击"启动服务"开始监听</p>
                <p className="pt-2 border-t border-border">启动后，任何发送到 http://localhost:{port} 的 HTTP 请求都会收到配置的响应。</p>
                <p className="text-info">所有接收到的请求都会记录到日志面板。</p>
              </div>
            ) : requests.length === 0 ? (
              <div className="flex items-center justify-center h-full text-xs text-muted-foreground">
                等待接收请求...
              </div>
            ) : (
              <div className="space-y-2">
                {requests.map((req, i) => (
                  <div key={i} className="border border-border rounded p-2 text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono font-medium">{req.method} {req.path}</span>
                      <span className="text-muted-foreground whitespace-nowrap ml-2">{req.timestamp}</span>
                    </div>
                    <div className="text-muted-foreground mb-1">来源: {req.source}</div>
                    {req.content && (
                      <pre className="bg-muted/50 rounded p-1.5 overflow-x-auto text-[11px] max-h-40 overflow-y-auto">{req.content}</pre>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </div>
      </div>
    </div>
  );
}