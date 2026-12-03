import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Play, Square, Loader2 } from "lucide-react";
import { loadFromBackend, saveConfig, saveToBackend, loadSavedConfig } from "@/lib/usePersistence";

const API_BASE = '/api';
const ENCODINGS = ['UTF-8', 'GBK', 'ISO-8859-1', 'ASCII'];

export function TcpServerModule() {
  const [port, setPort] = useState('9090');
  const [autoReply, setAutoReply] = useState('');
  const [replyIsHex, setReplyIsHex] = useState(false);
  const [encoding, setEncoding] = useState('UTF-8');
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const [requests, setRequests] = useState<any[]>([]);

  useEffect(() => {
    loadFromBackend('tcp_server_config').then(saved => {
      if (saved) {
        setPort(saved.port || '9090');
        setAutoReply(saved.autoReply || '');
        setReplyIsHex(saved.replyIsHex || false);
        setEncoding(saved.encoding || 'UTF-8');
      }
    });
    fetch(`${API_BASE}/tcp-server/status`).then(r => r.json()).then(d => {
      setRunning(d.running === true);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    saveConfig('tcp_server_config', { port, autoReply, replyIsHex, encoding });
  }, [port, autoReply, replyIsHex, encoding]);

  // Polling: fetch received requests
  useEffect(() => {
    if (!running) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE}/tcp-server/requests`);
        const data = await res.json();
        if (data.success) setRequests(data.data || []);
      } catch {}
    }, 3000);
    return () => clearInterval(interval);
  }, [running]);

  const handleSaveConfig = async () => {
    setSaveStatus('saving');
    const data = { port, autoReply, replyIsHex, encoding };
    const ok = await saveToBackend('tcp_server_config', data);
    setSaveStatus(ok ? 'saved' : 'error');
    setTimeout(() => setSaveStatus(''), 2500);
  };

  const handleStart = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/tcp-server/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          port: parseInt(port) || 9090,
          autoReply: autoReply || '',
          replyIsHex,
          encoding,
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
    await fetch(`${API_BASE}/tcp-server/stop`, { method: 'POST' });
    setRunning(false);
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">TCP 服务端</h2>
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
              <label className="text-xs text-muted-foreground mb-1 block">字符编码</label>
              <select value={encoding} onChange={e => setEncoding(e.target.value)} className="input-field w-full">
                {ENCODINGS.map(e => <option key={e} value={e}>{e}</option>)}
              </select>
            </div>

            <div>
              <label className="text-xs text-muted-foreground mb-1 block">自动回复内容</label>
              <textarea
                value={autoReply}
                onChange={e => setAutoReply(e.target.value)}
                className="input-field w-full h-32 resize-none font-mono text-xs"
                placeholder={replyIsHex ? "0x41 0x43 0x4B" : "输入回复内容，留空则不回复"}
              />
              <div className="flex items-center gap-2 mt-2">
                <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                  <input type="checkbox" checked={replyIsHex} onChange={e => setReplyIsHex(e.target.checked)} className="w-4 h-4 accent-primary" />
                  十六进制回复
                </label>
              </div>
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
                <p>1. 配置监听端口（如 9090）</p>
                <p>2. 选择字符编码（UTF-8/GBK 等）</p>
                <p>3. 设置自动回复内容（可选，留空则不回复）</p>
                <p>4. 勾选"十六进制回复"可发送十六进制字节流</p>
                <p>5. 点击"启动服务"开始监听</p>
                <p className="pt-2 border-t border-border">启动后，任何发送到 localhost:{port} 的 TCP 连接都会被接收。</p>
                <p className="text-info">所有接收到的数据和连接事件都会记录到日志面板，同时显示文本和十六进制格式。</p>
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
                      <pre className="bg-muted/50 rounded p-1.5 overflow-x-auto text-[11px] max-h-40 overflow-y-auto">{req.content}</pre>
                    )}
                    {req.hex && (
                      <details className="mt-1">
                        <summary className="text-muted-foreground cursor-pointer hover:text-foreground">十六进制</summary>
                        <pre className="bg-muted/50 rounded p-1.5 overflow-x-auto text-[11px] max-h-28 overflow-y-auto mt-1">{req.hex}</pre>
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