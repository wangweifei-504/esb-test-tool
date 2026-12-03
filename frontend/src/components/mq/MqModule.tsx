import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Send, Loader2, Plus, Trash2 } from "lucide-react";
import { api } from "@/api";
import { loadFromBackend, saveConfig, saveToBackend } from "@/lib/usePersistence";

const BROKER_TYPES = ['rabbitmq', 'kafka', 'rocketmq', 'mqtt', 'amqp', 'nats', 'pulsar'];

const BROKER_DEFAULTS: Record<string, { port: number; fields: string[] }> = {
  rabbitmq: { port: 5672, fields: ['virtualHost', 'exchange', 'queue', 'routingKey'] },
  kafka:    { port: 9092, fields: ['topic'] },
  rocketmq: { port: 9876, fields: ['topic', 'messageTag', 'groupId'] },
  mqtt:     { port: 1883, fields: ['topic', 'clientId', 'qos'] },
  amqp:     { port: 5672, fields: ['queue', 'topic'] },
  nats:     { port: 4222, fields: ['topic'] },
  pulsar:   { port: 6650, fields: ['topic', 'groupId'] },
};

interface KeyValue {
  key: string;
  value: string;
}

const BROKER_LABELS: Record<string, string> = {
  rabbitmq: 'RabbitMQ',
  kafka:    'Kafka',
  rocketmq: 'RocketMQ',
  mqtt:     'MQTT',
  amqp:     'AMQP 1.0',
  nats:     'NATS',
  pulsar:   'Pulsar',
};

export function MqModule() {
  const [brokerType, setBrokerType] = useState('rabbitmq');
  const [host, setHost] = useState('localhost');
  const [port, setPort] = useState('5672');
  const [username, setUsername] = useState('guest');
  const [password, setPassword] = useState('guest');
  const [virtualHost, setVirtualHost] = useState('/');
  const [exchange, setExchange] = useState('');
  const [queue, setQueue] = useState('');
  const [topic, setTopic] = useState('');
  const [routingKey, setRoutingKey] = useState('');
  const [messageTag, setMessageTag] = useState('');
  const [groupId, setGroupId] = useState('');
  const [clientId, setClientId] = useState('');
  const [qos, setQos] = useState('0');
  const [retained, setRetained] = useState(false);
  const [headers, setHeaders] = useState<KeyValue[]>([]);
  const [message, setMessage] = useState('{\n  "type": "test",\n  "data": "hello"\n}');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [saveStatus, setSaveStatus] = useState('');

  // Update default port when broker type changes
  useEffect(() => {
    const def = BROKER_DEFAULTS[brokerType];
    if (def) setPort(String(def.port));
  }, [brokerType]);

  useEffect(() => {
    loadFromBackend('mq_client_config').then(saved => {
      if (saved) {
        if (saved.brokerType) setBrokerType(saved.brokerType);
        if (saved.host) setHost(saved.host);
        if (saved.port) setPort(saved.port);
        if (saved.username) setUsername(saved.username);
        if (saved.password) setPassword(saved.password);
        if (saved.virtualHost) setVirtualHost(saved.virtualHost);
        if (saved.exchange) setExchange(saved.exchange);
        if (saved.queue) setQueue(saved.queue);
        if (saved.topic) setTopic(saved.topic);
        if (saved.routingKey) setRoutingKey(saved.routingKey);
        if (saved.messageTag) setMessageTag(saved.messageTag);
        if (saved.groupId) setGroupId(saved.groupId);
        if (saved.clientId) setClientId(saved.clientId);
        if (saved.qos) setQos(saved.qos);
        if (saved.retained !== undefined) setRetained(saved.retained);
        if (saved.message) setMessage(saved.message);
        setHeaders(saved.headers || []);
      }
    });
  }, []);

  useEffect(() => {
    saveConfig('mq_client_config', {
      brokerType, host, port, username, password, virtualHost,
      exchange, queue, topic, routingKey, messageTag, groupId,
      clientId, qos, retained, headers, message,
    });
  }, [brokerType, host, port, username, password, virtualHost,
      exchange, queue, topic, routingKey, messageTag, groupId,
      clientId, qos, retained, headers, message]);

  const addHeader = () => setHeaders([...headers, { key: '', value: '' }]);
  const removeHeader = (i: number) => setHeaders(headers.filter((_, idx) => idx !== i));
  const updateHeader = (i: number, field: 'key' | 'value', val: string) => {
    const next = [...headers];
    next[i] = { ...next[i], [field]: val };
    setHeaders(next);
  };

  const handleSaveConfig = async () => {
    setSaveStatus('saving');
    const data = {
      brokerType, host, port, username, password, virtualHost,
      exchange, queue, topic, routingKey, messageTag, groupId,
      clientId, qos, retained, headers, message,
    };
    const ok = await saveToBackend('mq_client_config', data);
    setSaveStatus(ok ? 'saved' : 'error');
    setTimeout(() => setSaveStatus(''), 2500);
  };

  const handleSend = async () => {
    setLoading(true);
    try {
      const headersMap: Record<string, string> = {};
      headers.forEach(h => { if (h.key) headersMap[h.key] = h.value; });

      const body: any = {
        brokerType, host,
        port: parseInt(port) || BROKER_DEFAULTS[brokerType]?.port || 5672,
        username, password, message,
      };

      // Add fields based on broker type
      if (['rabbitmq', 'amqp'].includes(brokerType)) {
        body.virtualHost = virtualHost;
        body.exchange = exchange;
        body.queue = queue;
        body.routingKey = routingKey;
      }
      if (['rabbitmq', 'kafka', 'rocketmq', 'pulsar'].includes(brokerType)) {
        body.headers = headersMap;
      }
      if (['kafka', 'rocketmq', 'mqtt', 'nats', 'pulsar'].includes(brokerType)) {
        body.topic = topic;
      }
      if (brokerType === 'rocketmq') {
        body.messageTag = messageTag;
        body.groupId = groupId;
      }
      if (brokerType === 'mqtt') {
        body.clientId = clientId;
        body.qos = parseInt(qos) || 0;
        body.retained = retained;
      }
      if (brokerType === 'amqp') {
        body.queue = queue;
        body.topic = topic;
      }
      if (brokerType === 'pulsar') {
        body.groupId = groupId;
      }

      const res = await api.mq.publish(body);
      if (res.success) setResult(res.data);
      else alert('发送失败: ' + res.error);
    } catch (e: any) {
      alert('错误: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  const showField = (field: string): boolean => {
    const def = BROKER_DEFAULTS[brokerType];
    return def?.fields.includes(field) ?? false;
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">MQ 消息队列</h2>
        <div className="flex items-center gap-2">
          {saveStatus && (
            <span className={`text-xs ${
              saveStatus === 'saved' ? 'text-success'
              : saveStatus === 'error' ? 'text-destructive' : 'text-info'
            }`}>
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
                <label className="text-xs text-muted-foreground mb-1 block">Broker 类型</label>
                <select value={brokerType} onChange={e => setBrokerType(e.target.value)} className="input-field w-full">
                  {BROKER_TYPES.map(t => <option key={t} value={t}>{BROKER_LABELS[t]}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">端口</label>
                <input
                  value={port}
                  onChange={e => setPort(e.target.value)}
                  className="input-field w-full"
                  type="number"
                  placeholder={String(BROKER_DEFAULTS[brokerType]?.port || 5672)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">主机地址</label>
                <input value={host} onChange={e => setHost(e.target.value)} className="input-field w-full" placeholder="localhost" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">用户名</label>
                <input value={username} onChange={e => setUsername(e.target.value)} className="input-field w-full" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">密码</label>
                <input value={password} onChange={e => setPassword(e.target.value)} className="input-field w-full" type="password" />
              </div>
              {showField('virtualHost') && (
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Virtual Host</label>
                  <input value={virtualHost} onChange={e => setVirtualHost(e.target.value)} className="input-field w-full" placeholder="/" />
                </div>
              )}
              {showField('clientId') && (
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Client ID</label>
                  <input value={clientId} onChange={e => setClientId(e.target.value)} className="input-field w-full" placeholder="auto-generate" />
                </div>
              )}
              {showField('qos') && (
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">QoS</label>
                  <select value={qos} onChange={e => setQos(e.target.value)} className="input-field w-full">
                    <option value="0">0 - 至多一次</option>
                    <option value="1">1 - 至少一次</option>
                    <option value="2">2 - 恰好一次</option>
                  </select>
                </div>
              )}
            </div>

            {/* RabbitMQ-specific fields */}
            {showField('exchange') && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Exchange</label>
                  <input value={exchange} onChange={e => setExchange(e.target.value)} className="input-field w-full" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Queue</label>
                  <input value={queue} onChange={e => setQueue(e.target.value)} className="input-field w-full" />
                </div>
              </div>
            )}

            {/* Topic-based broker fields */}
            {showField('topic') && (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">
                  {brokerType === 'nats' ? 'Subject' :
                   brokerType === 'mqtt' ? 'Topic' :
                   brokerType === 'amqp' ? 'Address' : 'Topic'}
                </label>
                <input value={topic} onChange={e => setTopic(e.target.value)} className="input-field w-full"
                  placeholder={
                    brokerType === 'nats' ? 'esb.subject' :
                    brokerType === 'mqtt' ? 'test/topic' : 'my-topic'
                  } />
              </div>
            )}

            {/* AMQP-specific: queue field */}
            {brokerType === 'amqp' && (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Queue 名称</label>
                <input value={queue} onChange={e => setQueue(e.target.value)} className="input-field w-full" placeholder="esb-queue" />
              </div>
            )}

            {/* RocketMQ-specific */}
            {showField('messageTag') && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Message Tag</label>
                  <input value={messageTag} onChange={e => setMessageTag(e.target.value)} className="input-field w-full" placeholder="*" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Producer Group</label>
                  <input value={groupId} onChange={e => setGroupId(e.target.value)} className="input-field w-full" placeholder="esb-producer-group" />
                </div>
              </div>
            )}

            {/* Pulsar-specific */}
            {brokerType === 'pulsar' && showField('groupId') && (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Group ID / Subscription</label>
                <input value={groupId} onChange={e => setGroupId(e.target.value)} className="input-field w-full" placeholder="esb-pulsar-subscription" />
              </div>
            )}

            {/* RabbitMQ routing key */}
            {showField('routingKey') && (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Routing Key</label>
                <input value={routingKey} onChange={e => setRoutingKey(e.target.value)} className="input-field w-full" />
              </div>
            )}

            {/* MQTT retained flag */}
            {brokerType === 'mqtt' && (
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                  <input type="checkbox" checked={retained} onChange={e => setRetained(e.target.checked)} className="w-4 h-4 accent-primary" />
                  保留消息 (Retained)
                </label>
              </div>
            )}

            {/* RabbitMQ + Kafka + RocketMQ + Pulsar headers */}
            {['rabbitmq', 'kafka', 'rocketmq', 'pulsar'].includes(brokerType) && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-muted-foreground">Headers</label>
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
            )}

            <div>
              <label className="text-xs text-muted-foreground mb-1 block">消息内容</label>
              <textarea
                value={message}
                onChange={e => setMessage(e.target.value)}
                className="input-field w-full h-32 resize-none font-mono"
              />
            </div>

            <Button onClick={handleSend} disabled={loading} className="btn-primary w-full">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span className="ml-2">发布消息</span>
            </Button>
          </CardContent>
        </div>

        <div className="w-1/2 flex flex-col overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">发送结果</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto px-4 pb-4">
            {result ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className="badge badge-success">发送成功</span>
                  <span className="text-xs text-muted-foreground">{result.broker}</span>
                  {result.duration && <span className="text-xs text-muted-foreground">{result.duration}ms</span>}
                </div>
                <pre className="bg-background/50 rounded p-3 text-xs text-foreground overflow-auto">
                  {JSON.stringify(result, null, 2)}
                </pre>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                配置连接后点击发布消息
              </div>
            )}
          </CardContent>
        </div>
      </div>
    </div>
  );
}
