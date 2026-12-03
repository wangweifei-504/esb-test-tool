import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Trash2, RefreshCw, Filter, ArrowDownLeft, ArrowUpRight, Clock, Loader2 } from "lucide-react";
import { api, LogEntry } from "@/api";

const PROTOCOLS = ['ALL', 'HTTP', 'TCP', 'WEBSERVICE', 'MQ', 'DB'];

export function LogPanel() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [protocolFilter, setProtocolFilter] = useState('ALL');
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [expandedLog, setExpandedLog] = useState<string | null>(null);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await api.log.get(0, 100, protocolFilter === 'ALL' ? undefined : protocolFilter, keyword || undefined);
      if (res.success) {
        setLogs(res.data);
        setTotal(res.total);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
    const interval = setInterval(fetchLogs, 5000);
    return () => clearInterval(interval);
  }, [protocolFilter, keyword]);

  const handleClear = async () => {
    await api.log.clear();
    setLogs([]);
    setTotal(0);
  };

  const getDirectionIcon = (dir: 'IN' | 'OUT') => dir === 'IN' ? ArrowDownLeft : ArrowUpRight;

  const getProtocolBadge = (protocol: string) => {
    const classes: Record<string, string> = {
      HTTP: 'badge-info',
      TCP: 'badge-warning',
      WEBSERVICE: 'badge-success',
      MQ: 'badge-info',
      DB: 'badge-warning',
    };
    return classes[protocol] || 'badge-info';
  };

  const formatTimestamp = (ts: string) => {
    try {
      const d = new Date(ts);
      const h = String(d.getHours()).padStart(2, '0');
      const m = String(d.getMinutes()).padStart(2, '0');
      const s = String(d.getSeconds()).padStart(2, '0');
      const ms = String(d.getMilliseconds()).padStart(3, '0');
      return `${h}:${m}:${s}.${ms}`;
    } catch {
      return ts;
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">统一日志面板</h2>
        <div className="flex items-center gap-2">
          <select value={protocolFilter} onChange={e => setProtocolFilter(e.target.value)} className="input-field w-24">
            {PROTOCOLS.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          <input
            value={keyword}
            onChange={e => setKeyword(e.target.value)}
            className="input-field w-48"
            placeholder="搜索关键字..."
          />
          <Button onClick={fetchLogs} variant="outline" size="sm" disabled={loading}>
            {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
          </Button>
          <Button onClick={handleClear} variant="outline" size="sm" className="text-destructive">
            <Trash2 className="w-3 h-3" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {logs.length === 0 ? (
          <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
            暂无日志记录
          </div>
        ) : (
          <div className="divide-y divide-border">
            {logs.map(log => (
              <div key={log.id} className="p-2 hover:bg-accent/30 cursor-pointer transition-colors">
                <div className="flex items-center gap-2 text-xs" onClick={() => setExpandedLog(expandedLog === log.id ? null : log.id)}>
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatTimestamp(log.timestamp)}
                  </span>
                  <span className={`flex items-center gap-1 ${log.direction === 'IN' ? 'text-success' : 'text-info'}`}>
                    {(() => { const Icon = getDirectionIcon(log.direction); return <Icon className="w-3 h-3" />; })()}
                    {log.direction}
                  </span>
                  <span className={`badge ${getProtocolBadge(log.protocol)}`}>{log.protocol}</span>
                  <span className="text-foreground truncate flex-1">{log.sourceTarget}</span>
                  <span className={`badge ${log.status === 'SUCCESS' ? 'badge-success' : 'badge-danger'}`}>
                    {log.status}
                  </span>
                  {log.duration && <span className="text-muted-foreground">{log.duration}ms</span>}
                </div>
                <div className="text-xs text-muted-foreground truncate mt-1 pl-1">{log.summary}</div>
                {expandedLog === log.id && (
                  <div className="mt-2 p-2 bg-background/50 rounded text-xs font-mono whitespace-pre-wrap break-all max-h-48 overflow-auto">
                    {log.detail}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="p-2 border-t border-border text-xs text-muted-foreground">
        共 {total} 条日志
      </div>
    </div>
  );
}