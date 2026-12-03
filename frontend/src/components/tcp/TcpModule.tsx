import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Send, Loader2 } from "lucide-react";
import { api, TcpResult } from "@/api";
import { loadFromBackend, saveConfig, saveToBackend, loadSavedConfig } from "@/lib/usePersistence";

const ENCODINGS = ['UTF-8', 'GBK', 'ISO-8859-1', 'ASCII'];

export function TcpModule() {
  const [host, setHost] = useState('localhost');
  const [port, setPort] = useState('8080');
  const [message, setMessage] = useState('Hello World');
  const [isHex, setIsHex] = useState(false);
  const [encoding, setEncoding] = useState('UTF-8');
  const [keepAlive, setKeepAlive] = useState(false);
  const [connectTimeout, setConnectTimeout] = useState('30000');
  const [readTimeout, setReadTimeout] = useState('5000');
  const [delimiter, setDelimiter] = useState('');
  const [fixedLength, setFixedLength] = useState('0');
  const [result, setResult] = useState<TcpResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');

  useEffect(() => {
    loadFromBackend('tcp_client_config').then(saved => {
      if (saved) {
        if (saved.host) setHost(saved.host);
        if (saved.port) setPort(saved.port);
        if (saved.message) setMessage(saved.message);
        if (saved.isHex !== undefined) setIsHex(saved.isHex);
        if (saved.encoding) setEncoding(saved.encoding);
        if (saved.keepAlive !== undefined) setKeepAlive(saved.keepAlive);
        if (saved.connectTimeout) setConnectTimeout(saved.connectTimeout);
        if (saved.readTimeout) setReadTimeout(saved.readTimeout);
        if (saved.delimiter !== undefined) setDelimiter(saved.delimiter);
        if (saved.fixedLength) setFixedLength(saved.fixedLength);
      }
    });
  }, []);

  useEffect(() => {
    saveConfig('tcp_client_config', { host, port, message, isHex, encoding, keepAlive, connectTimeout, readTimeout, delimiter, fixedLength });
  }, [host, port, message, isHex, encoding, keepAlive, connectTimeout, readTimeout, delimiter, fixedLength]);

  const handleSaveConfig = async () => {
    setSaveStatus('saving');
    const data = { host, port, message, isHex, encoding, keepAlive, connectTimeout, readTimeout, delimiter, fixedLength };
    const ok = await saveToBackend('tcp_client_config', data);
    setSaveStatus(ok ? 'saved' : 'error');
    setTimeout(() => setSaveStatus(''), 2500);
  };

  const handleSend = async () => {
    setLoading(true);
    try {
      const res = await api.tcp.send({
        host,
        port: parseInt(port) || 8080,
        message,
        isHex,
        encoding,
        keepAlive,
        connectTimeout: parseInt(connectTimeout) || 30000,
        readTimeout: parseInt(readTimeout) || 5000,
        delimiter: delimiter || undefined,
        fixedLength: parseInt(fixedLength) || 0,
      });
      if (res.success) setResult(res.data);
      else alert('发送失败: ' + res.error);
    } catch (e: any) {
      alert('错误: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">TCP 客户端</h2>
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
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* 配置面板 */}
        <div className="w-1/2 border-r border-border flex flex-col overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">连接配置</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto space-y-4 px-4 pb-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">主机地址</label>
                <input value={host} onChange={e => setHost(e.target.value)} className="input-field w-full" placeholder="localhost" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">端口</label>
                <input value={port} onChange={e => setPort(e.target.value)} className="input-field w-full" placeholder="8080" type="number" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">连接超时(ms)</label>
                <input value={connectTimeout} onChange={e => setConnectTimeout(e.target.value)} className="input-field w-full" type="number" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">读取超时(ms)</label>
                <input value={readTimeout} onChange={e => setReadTimeout(e.target.value)} className="input-field w-full" type="number" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">字符编码</label>
                <select value={encoding} onChange={e => setEncoding(e.target.value)} className="input-field w-full">
                  {ENCODINGS.map(e => <option key={e} value={e}>{e}</option>)}
                </select>
              </div>
              <div className="flex items-center gap-4 pt-5">
                <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                  <input type="checkbox" checked={isHex} onChange={e => setIsHex(e.target.checked)} className="w-4 h-4 accent-primary" />
                  十六进制发送
                </label>
                <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                  <input type="checkbox" checked={keepAlive} onChange={e => setKeepAlive(e.target.checked)} className="w-4 h-4 accent-primary" />
                  长连接
                </label>
              </div>
            </div>

            <div className="border-t border-border pt-4">
              <p className="text-xs text-muted-foreground mb-2">粘包/拆包处理</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">分隔符(十六进制)</label>
                  <input value={delimiter} onChange={e => setDelimiter(e.target.value)} className="input-field w-full" placeholder="如: 0D" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">固定长度</label>
                  <input value={fixedLength} onChange={e => setFixedLength(e.target.value)} className="input-field w-full" type="number" placeholder="0" />
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs text-muted-foreground mb-1 block">发送内容</label>
              <textarea
                value={message}
                onChange={e => setMessage(e.target.value)}
                className="input-field w-full h-32 resize-none font-mono"
                placeholder={isHex ? "0x48 0x65 0x6C 0x6C 0x6F" : "输入文本或十六进制字节流"}
              />
            </div>

            <Button onClick={handleSend} disabled={loading} className="btn-primary w-full">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span className="ml-2">发送</span>
            </Button>
          </CardContent>
        </div>

        {/* 响应面板 */}
        <div className="w-1/2 flex flex-col overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">响应</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto px-4 pb-4">
            {result ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className="badge badge-success">成功</span>
                  <span className="text-xs text-muted-foreground">{result.duration}ms</span>
                  <span className="text-xs text-muted-foreground">编码: {result.encoding}</span>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">文本响应</p>
                  <pre className="bg-background/50 rounded p-3 text-xs text-foreground overflow-auto max-h-48 whitespace-pre-wrap break-all">
                    {result.message}
                  </pre>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">十六进制</p>
                  <pre className="bg-background/50 rounded p-3 text-xs text-info overflow-auto max-h-48 whitespace-pre-wrap break-all">
                    {result.hexDump}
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