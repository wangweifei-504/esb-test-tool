import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Play, Square, Loader2 } from "lucide-react";
import { loadFromBackend, saveConfig, saveToBackend, loadSavedConfig } from "@/lib/usePersistence";

const API_BASE = '/api';

export function WebServiceServerModule() {
  const [port, setPort] = useState('8082');
  const [soapResponse, setSoapResponse] = useState(`<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <Response xmlns="http://example.com/">
      <Status>Success</Status>
      <Message>Hello from WebService Server</Message>
    </Response>
  </soap:Body>
</soap:Envelope>`);
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const [requests, setRequests] = useState<any[]>([]);

  useEffect(() => {
    loadFromBackend('webservice_server_config').then(saved => {
      if (saved) {
        setPort(saved.port || '8082');
        setSoapResponse(saved.soapResponse || '');
      }
    });
    fetch(`${API_BASE}/webservice-server/status`).then(r => r.json()).then(d => {
      setRunning(d.running === true);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    saveConfig('webservice_server_config', { port, soapResponse });
  }, [port, soapResponse]);

  // Polling: fetch received requests
  useEffect(() => {
    if (!running) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE}/webservice-server/requests`);
        const data = await res.json();
        if (data.success) setRequests(data.data || []);
      } catch {}
    }, 3000);
    return () => clearInterval(interval);
  }, [running]);

  const handleSaveConfig = async () => {
    setSaveStatus('saving');
    const data = { port, soapResponse };
    const ok = await saveToBackend('webservice_server_config', data);
    setSaveStatus(ok ? 'saved' : 'error');
    setTimeout(() => setSaveStatus(''), 2500);
  };

  const handleStart = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/webservice-server/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          port: parseInt(port) || 8082,
          soapResponse,
        }),
      });
      const data = await res.json();
      if (data.success) setRunning(true);
      else alert('启动失败：' + data.error);
    } catch (e: any) {
      alert('错误：' + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStop = async () => {
    await fetch(`${API_BASE}/webservice-server/stop`, { method: 'POST' });
    setRunning(false);
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">WebService 服务端</h2>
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
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">监听端口</label>
              <input value={port} onChange={e => setPort(e.target.value)} className="input-field w-full" type="number" />
            </div>

            <div>
              <label className="text-xs text-muted-foreground mb-1 block">SOAP 响应报文</label>
              <textarea
                value={soapResponse}
                onChange={e => setSoapResponse(e.target.value)}
                className="input-field w-full h-64 resize-none font-mono text-xs"
                placeholder="SOAP Envelope..."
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
                <p>1. 配置监听端口（如 8082）</p>
                <p>2. 编写 SOAP 响应报文（完整的 SOAP Envelope）</p>
                <p>3. 点击"启动服务"开始监听</p>
                <p className="pt-2 border-t border-border">启动后，服务会接收所有 SOAP 请求并返回配置的响应报文。</p>
                <p className="text-info">所有接收到的 SOAP 请求都会记录到日志面板。</p>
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
                      <span className="text-muted-foreground">来源: {req.source}</span>
                      <span className="text-muted-foreground whitespace-nowrap ml-2">{req.timestamp}</span>
                    </div>
                    {req.content && (
                      <details>
                        <summary className="text-muted-foreground cursor-pointer hover:text-foreground mb-1">SOAP 请求报文</summary>
                        <pre className="bg-muted/50 rounded p-1.5 overflow-x-auto text-[11px] max-h-52 overflow-y-auto">{req.content}</pre>
                      </details>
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