import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Send, Loader2, FileSearch } from "lucide-react";
import { api } from "@/api";
import { loadFromBackend, saveConfig, saveToBackend, loadSavedConfig } from "@/lib/usePersistence";

export function WebServiceModule() {
  const [wsdlUrl, setWsdlUrl] = useState('');
  const [operations, setOperations] = useState<string[]>([]);
  const [selectedOperation, setSelectedOperation] = useState('');
  const [soapEnvelope, setSoapEnvelope] = useState('');
  const [response, setResponse] = useState('');
  const [loading, setLoading] = useState(false);
  const [parseLoading, setParseLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');

  useEffect(() => {
    loadFromBackend('webservice_client_config').then(saved => {
      if (saved) {
        if (saved.wsdlUrl) setWsdlUrl(saved.wsdlUrl);
        if (saved.soapEnvelope) setSoapEnvelope(saved.soapEnvelope);
        if (saved.selectedOperation) setSelectedOperation(saved.selectedOperation);
      }
    });
  }, []);

  useEffect(() => {
    saveConfig('webservice_client_config', { wsdlUrl, soapEnvelope, selectedOperation });
  }, [wsdlUrl, soapEnvelope, selectedOperation]);

  const handleSaveConfig = async () => {
    setSaveStatus('saving');
    const data = { wsdlUrl, soapEnvelope, selectedOperation };
    const ok = await saveToBackend('webservice_client_config', data);
    setSaveStatus(ok ? 'saved' : 'error');
    setTimeout(() => setSaveStatus(''), 2500);
  };

  const handleParseWsdl = async () => {
    if (!wsdlUrl) return;
    setParseLoading(true);
    try {
      const res = await api.webservice.parseWsdl(wsdlUrl);
      if (res.success) {
        setOperations(res.data.operations || []);
        if (res.data.operations?.length > 0) {
          setSelectedOperation(res.data.operations[0]);
          const templateRes = await api.webservice.generateTemplate(res.data.operations[0], res.data.wsdlContent);
          if (templateRes.success) setSoapEnvelope(templateRes.data.template);
        }
      } else alert('解析失败: ' + res.error);
    } catch (e: any) {
      alert('错误: ' + e.message);
    } finally {
      setParseLoading(false);
    }
  };

  const handleOperationChange = async (op: string) => {
    setSelectedOperation(op);
    try {
      const res = await api.webservice.parseWsdl(wsdlUrl);
      if (res.success) {
        const templateRes = await api.webservice.generateTemplate(op, res.data.wsdlContent);
        if (templateRes.success) setSoapEnvelope(templateRes.data.template);
      }
    } catch {}
  };

  const handleSend = async () => {
    if (!wsdlUrl || !soapEnvelope) return;
    setLoading(true);
    try {
      const res = await api.webservice.send({
        wsdlUrl,
        operation: selectedOperation,
        soapEnvelope,
        timeout: 30000,
      });
      if (res.success) setResponse(res.data.response);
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
        <h2 className="text-sm font-semibold text-foreground">WebService (SOAP) 客户端</h2>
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
            <CardTitle className="text-sm">请求配置</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto space-y-4 px-4 pb-4">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">WSDL 地址</label>
              <div className="flex gap-2">
                <input
                  value={wsdlUrl}
                  onChange={e => setWsdlUrl(e.target.value)}
                  className="input-field flex-1"
                  placeholder="http://example.com/service?wsdl"
                />
                <Button onClick={handleParseWsdl} disabled={parseLoading} variant="outline" size="sm">
                  {parseLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <FileSearch className="w-3 h-3" />}
                  解析
                </Button>
              </div>
            </div>

            {operations.length > 0 && (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">选择操作</label>
                <select
                  value={selectedOperation}
                  onChange={e => handleOperationChange(e.target.value)}
                  className="input-field w-full"
                >
                  {operations.map(op => <option key={op} value={op}>{op}</option>)}
                </select>
              </div>
            )}

            <div>
              <label className="text-xs text-muted-foreground mb-1 block">SOAP Envelope</label>
              <textarea
                value={soapEnvelope}
                onChange={e => setSoapEnvelope(e.target.value)}
                className="input-field w-full h-64 resize-none font-mono text-xs"
                placeholder="SOAP请求报文..."
              />
            </div>

            <Button onClick={handleSend} disabled={loading || !soapEnvelope} className="btn-primary w-full">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span className="ml-2">发送 SOAP 请求</span>
            </Button>
          </CardContent>
        </div>

        <div className="w-1/2 flex flex-col overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">SOAP 响应</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto px-4 pb-4">
            {response ? (
              <pre className="bg-background/50 rounded p-3 text-xs text-foreground overflow-auto h-full whitespace-pre-wrap break-all">
                {response}
              </pre>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                {operations.length > 0 ? '选择操作后点击发送' : '先解析WSDL获取可用操作'}
              </div>
            )}
          </CardContent>
        </div>
      </div>
    </div>
  );

}