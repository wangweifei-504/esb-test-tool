import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Play, Loader2, Plus, Trash2 } from "lucide-react";
import { loadFromBackend, saveConfig, saveToBackend, loadSavedConfig } from "@/lib/usePersistence";
import { api } from "@/api";

const DB_TYPES = ['mysql', 'postgresql', 'sqlserver', 'oracle'];

export function DatabaseModule() {
  const [dbType, setDbType] = useState('mysql');
  const [host, setHost] = useState('localhost');
  const [port, setPort] = useState('3306');
  const [database, setDatabase] = useState('test');
  const [username, setUsername] = useState('root');
  const [password, setPassword] = useState('');
  const [sqls, setSqls] = useState<string[]>(['SELECT 1']);
  const [isQuery, setIsQuery] = useState(true);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [saveStatus, setSaveStatus] = useState('');

  useEffect(() => {
    loadFromBackend('db_config').then(saved => {
      if (saved) {
        if (saved.dbType) setDbType(saved.dbType);
        if (saved.host) setHost(saved.host);
        if (saved.port) setPort(saved.port);
        if (saved.database) setDatabase(saved.database);
        if (saved.username) setUsername(saved.username);
        if (saved.password) setPassword(saved.password);
        if (saved.isQuery !== undefined) setIsQuery(saved.isQuery);
        if (saved.sqls) setSqls(saved.sqls);
      }
    });
  }, []);

  useEffect(() => {
    saveConfig('db_config', { dbType, host, port, database, username, password, isQuery, sqls });
  }, [dbType, host, port, database, username, password, isQuery, sqls]);

  const defaultPorts: Record<string, string> = {
    mysql: '3306',
    postgresql: '5432',
    sqlserver: '1433',
    oracle: '1521',
  };

  const handleDbTypeChange = (type: string) => {
    setDbType(type);
    setPort(defaultPorts[type] || '3306');
  };

  const addSql = () => setSqls([...sqls, '']);
  const removeSql = (i: number) => setSqls(sqls.filter((_, idx) => idx !== i));
  const updateSql = (i: number, val: string) => {
    const next = [...sqls];
    next[i] = val;
    setSqls(next);
  };

  const handleSaveConfig = async () => {
    setSaveStatus('saving');
    const data = { dbType, host, port, database, username, password, isQuery, sqls };
    const ok = await saveToBackend('db_config', data);
    setSaveStatus(ok ? 'saved' : 'error');
    setTimeout(() => setSaveStatus(''), 2500);
  };

  const handleExecute = async () => {
    setLoading(true);
    try {
      const res = await api.database.execute({
        dbType,
        host,
        port: parseInt(port) || 3306,
        database,
        username,
        password,
        sqlStatements: sqls.filter(s => s.trim()),
        isQuery,
      });
      if (res.success) setResult(res.data);
      else alert('执行失败: ' + res.error);
    } catch (e: any) {
      alert('错误: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">数据库操作</h2>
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
        <div className="w-1/2 border-r border-border flex flex-col overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">连接配置</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto space-y-4 px-4 pb-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">数据库类型</label>
                <select value={dbType} onChange={e => handleDbTypeChange(e.target.value)} className="input-field w-full">
                  {DB_TYPES.map(t => <option key={t} value={t}>{t.toUpperCase()}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">端口</label>
                <input value={port} onChange={e => setPort(e.target.value)} className="input-field w-full" type="number" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">主机地址</label>
                <input value={host} onChange={e => setHost(e.target.value)} className="input-field w-full" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">数据库</label>
                <input value={database} onChange={e => setDatabase(e.target.value)} className="input-field w-full" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">用户名</label>
                <input value={username} onChange={e => setUsername(e.target.value)} className="input-field w-full" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">密码</label>
                <input value={password} onChange={e => setPassword(e.target.value)} className="input-field w-full" type="password" />
              </div>
            </div>

            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                <input type="radio" checked={isQuery} onChange={() => setIsQuery(true)} className="w-4 h-4 accent-primary" />
                查询 (SELECT)
              </label>
              <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                <input type="radio" checked={!isQuery} onChange={() => setIsQuery(false)} className="w-4 h-4 accent-primary" />
                写入 (INSERT/UPDATE/DELETE)
              </label>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs text-muted-foreground">SQL 语句</label>
                <button onClick={addSql} className="text-xs text-primary hover:underline flex items-center gap-1">
                  <Plus className="w-3 h-3" />添加
                </button>
              </div>
              {sqls.map((sql, i) => (
                <div key={i} className="flex gap-1 mb-2">
                  <textarea
                    value={sql}
                    onChange={e => updateSql(i, e.target.value)}
                    className="input-field flex-1 h-20 resize-none font-mono text-xs"
                    placeholder={isQuery ? "SELECT * FROM table" : "INSERT INTO table VALUES (...)"}
                  />
                  <button onClick={() => removeSql(i)} className="text-destructive hover:text-destructive/80 self-start mt-2">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>

            <Button onClick={handleExecute} disabled={loading || sqls.filter(s => s.trim()).length === 0} className="btn-primary w-full">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span className="ml-2">执行 SQL</span>
            </Button>
          </CardContent>
        </div>

        <div className="w-1/2 flex flex-col overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">执行结果</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto px-4 pb-4">
            {result ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className="badge badge-success">执行成功</span>
                  <span className="text-xs text-muted-foreground">{result.duration}ms</span>
                  {!isQuery && <span className="text-xs text-muted-foreground">影响行数: {result.totalAffectedRows}</span>}
                </div>
                {result.results?.map((r: any, i: number) => (
                  <div key={i} className="border border-border rounded p-2">
                    <p className="text-xs text-muted-foreground mb-1">SQL: {r.sql?.substring(0, 50)}...</p>
                    {isQuery ? (
                      <div className="overflow-auto max-h-40">
                        <table className="w-full text-xs">
                          <tbody>
                            {r.rows?.slice(0, 20)?.map((row: any, ri: number) => (
                              <tr key={ri} className="border-b border-border/50">
                                {Object.entries(row).map(([k, v]) => (
                                  <td key={k} className="px-2 py-1 text-foreground">{String(v)}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-xs text-foreground">影响 {r.affectedRows} 行</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                配置连接后点击执行SQL
              </div>
            )}
          </CardContent>
        </div>
      </div>
    </div>
  );
}