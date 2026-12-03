import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Play, Square, Loader2 } from "lucide-react";
import { loadFromBackend, saveConfig, saveToBackend } from "@/lib/usePersistence";

const API_BASE = '/api';

const BROKER_TYPES = ['rabbitmq', 'kafka', 'rocketmq', 'mqtt', 'amqp', 'nats', 'pulsar'];

const BROKER_DEFAULTS: Record<string, { port: number; label: string }> = {
  rabbitmq: { port: 5672, label: 'RabbitMQ' },
  kafka:    { port: 9092, label: 'Kafka' },
  rocketmq: { port: 9876, label: 'RocketMQ' },
  mqtt:     { port: 1883, label: 'MQTT' },
  amqp:     { port: 5672, label: 'AMQP 1.0' },
  nats:     { port: 4222, label: 'NATS' },
  pulsar:   { port: 6650, label: 'Pulsar' },
};

export function MqConsumerModule() {
  const [brokerType, setBrokerType] = useState('rabbitmq');
  const [host, setHost] = useState('localhost');
  const [port, setPort] = useState('5672');
  const [username, setUsername] = useState('guest');
  const [password, setPassword] = useState('guest');
  const [virtualHost, setVirtualHost] = useState('/');
  const [queue, setQueue] = useState('');
  const [topic, setTopic] = useState('');
  const [messageTag, setMessageTag] = useState('');
  const [groupId, setGroupId] = useState('');
  const [clientId, setClientId] = useState('');
  const [qos, setQos] = useState('0');
  const [queueGroup, setQueueGroup] = useState('');
  const [autoAck, setAutoAck] = useState(true);
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const [messages, setMessages] = useState<any[]>([]);

  useEffect(() => {
    loadFromBackend('mq_consumer_config').then(saved => {
      if (saved) {
        setBrokerType(saved.brokerType || 'rabbitmq');
        setHost(saved.host || 'localhost');
        setPort(saved.port || '5672');
        setUsername(saved.username || 'guest');
        setPassword(saved.password || 'guest');
        setVirtualHost(saved.virtualHost || '/');
        setQueue(saved.queue || '');
        setTopic(saved.topic || '');
        setMessageTag(saved.messageTag || '');
        setGroupId(saved.groupId || '');
        setClientId(saved.clientId || '');
        setQos(saved.qos || '0');
        setQueueGroup(saved.queueGroup || '');
        setAutoAck(saved.autoAck !== undefined ? saved.autoAck : true);
      }
    });
    fetch(`${API_BASE}/mq-consumer/status`).then(r => r.json()).then(d => {
      if (d.running) setRunning(true);
    }).catch(() => {});
  }, []);

  // Update default port when broker type changes
  useEffect(() => {
    const def = BROKER_DEFAULTS[brokerType];
    if (def) setPort(String(def.port));
  }, [brokerType]);

  useEffect(() => {
    saveConfig('mq_consumer_config', {
      brokerType, host, port, username, password, virtualHost,
      queue, topic, messageTag, groupId, clientId, qos, queueGroup, autoAck,
    });
  }, [brokerType, host, port, username, password, virtualHost,
      queue, topic, messageTag, groupId, clientId, qos, queueGroup, autoAck]);

  // Polling: fetch received messages
  useEffect(() => {
    if (!running) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE}/mq-consumer/requests`);
        const data = await res.json();
        if (data.success) setMessages(data.data || []);
      } catch {}
    }, 3000);
    return () => clearInterval(interval);
  }, [running]);

  const handleSaveConfig = async () => {
    setSaveStatus('saving');
    const data = {
      brokerType, host, port, username, password, virtualHost,
      queue, topic, messageTag, groupId, clientId, qos, queueGroup, autoAck,
    };
    const ok = await saveToBackend('mq_consumer_config', data);
    setSaveStatus(ok ? 'saved' : 'error');
    setTimeout(() => setSaveStatus(''), 2500);
  };

  const buildStartBody = () => {
    const body: any = {
      brokerType, host,
      port: parseInt(port) || BROKER_DEFAULTS[brokerType]?.port || 5672,
      username, password,
    };

    switch (brokerType) {
      case 'rabbitmq':
        body.virtualHost = virtualHost;
        body.queue = queue;
        body.autoAck = autoAck;
        break;
      case 'kafka':
        body.topic = topic;
        break;
      case 'rocketmq':
        body.topic = topic;
        body.messageTag = messageTag;
        body.groupId = groupId;
        break;
      case 'mqtt':
        body.topic = topic;
        body.clientId = clientId;
        body.qos = parseInt(qos) || 0;
        break;
      case 'amqp':
        body.queue = queue;
        body.topic = topic;
        break;
      case 'nats':
        body.topic = topic;
        body.queueGroup = queueGroup;
        break;
      case 'pulsar':
        body.topic = topic;
        body.groupId = groupId;
        break;
    }
    return body;
  };

  const handleStart = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/mq-consumer/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildStartBody()),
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
    await fetch(`${API_BASE}/mq-consumer/stop`, { method: 'POST' });
    setRunning(false);
  };

  const showQueueField = () => ['rabbitmq', 'amqp'].includes(brokerType);
  const showTopicField = () => ['kafka', 'rocketmq', 'mqtt', 'nats', 'pulsar'].includes(brokerType);

  const getDestLabel = () => {
    switch (brokerType) {
      case 'kafka': return 'Topic';
      case 'rocketmq': return 'Topic';
      case 'mqtt': return 'Topic';
      case 'nats': return 'Subject';
      case 'pulsar': return 'Topic';
      case 'amqp': return 'Queue / Address';
      default: return 'Queue';
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <div className="p-3 border-b border-border flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">MQ 消费者</h2>
        <div className="flex items-center gap-2">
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
            <CardTitle className="text-sm">消费者配置</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto space-y-4 px-4 pb-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Broker 类型</label>
                <select value={brokerType} onChange={e => setBrokerType(e.target.value)} className="input-field w-full">
                  {BROKER_TYPES.map(t => (
                    <option key={t} value={t}>{BROKER_DEFAULTS[t]?.label || t.toUpperCase()}</option>
                  ))}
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
                <input value={host} onChange={e => setHost(e.target.value)} className="input-field w-full" />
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

              {brokerType === 'rabbitmq' && (
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Virtual Host</label>
                  <input value={virtualHost} onChange={e => setVirtualHost(e.target.value)} className="input-field w-full" placeholder="/" />
                </div>
              )}

              {brokerType === 'mqtt' && (
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Client ID</label>
                  <input value={clientId} onChange={e => setClientId(e.target.value)} className="input-field w-full" placeholder="auto-generate" />
                </div>
              )}

              {brokerType === 'mqtt' && (
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">QoS</label>
                  <select value={qos} onChange={e => setQos(e.target.value)} className="input-field w-full">
                    <option value="0">0 - 至多一次</option>
                    <option value="1">1 - 至少一次</option>
                    <option value="2">2 - 恰好一次</option>
                  </select>
                </div>
              )}

              {brokerType === 'nats' && (
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Queue Group</label>
                  <input value={queueGroup} onChange={e => setQueueGroup(e.target.value)} className="input-field w-full" placeholder="optional" />
                </div>
              )}
            </div>

            {/* Queue field for RabbitMQ / AMQP */}
            {showQueueField() && (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">{getDestLabel()}</label>
                <input value={queue} onChange={e => setQueue(e.target.value)} className="input-field w-full"
                  placeholder={brokerType === 'amqp' ? 'esb-queue' : 'my-queue'} />
              </div>
            )}

            {/* Topic field for Kafka / RocketMQ / MQTT / NATS / Pulsar */}
            {showTopicField() && (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">{getDestLabel()}</label>
                <input value={topic} onChange={e => setTopic(e.target.value)} className="input-field w-full"
                  placeholder={
                    brokerType === 'nats' ? 'esb.subject' :
                    brokerType === 'mqtt' ? 'test/topic' : 'my-topic'
                  } />
              </div>
            )}

            {/* RocketMQ-specific */}
            {brokerType === 'rocketmq' && (
              <>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Message Tag</label>
                  <input value={messageTag} onChange={e => setMessageTag(e.target.value)} className="input-field w-full" placeholder="*" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Consumer Group</label>
                  <input value={groupId} onChange={e => setGroupId(e.target.value)} className="input-field w-full" placeholder="esb-consumer-group" />
                </div>
              </>
            )}

            {/* Pulsar-specific */}
            {brokerType === 'pulsar' && (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Subscription Name</label>
                <input value={groupId} onChange={e => setGroupId(e.target.value)} className="input-field w-full" placeholder="esb-subscription" />
              </div>
            )}

            {/* RabbitMQ auto ack */}
            {brokerType === 'rabbitmq' && (
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                  <input type="checkbox" checked={autoAck} onChange={e => setAutoAck(e.target.checked)} className="w-4 h-4 accent-primary" />
                  自动确认 (Auto ACK)
                </label>
              </div>
            )}

            <div className="flex gap-2">
              {!running ? (
                <Button onClick={handleStart} disabled={loading} className="btn-primary flex-1">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                  <span className="ml-2">启动消费者</span>
                </Button>
              ) : (
                <Button onClick={handleStop} variant="destructive" className="flex-1">
                  <Square className="w-4 h-4" />
                  <span className="ml-2">停止消费者</span>
                </Button>
              )}
            </div>
          </CardContent>
        </div>

        <div className="w-1/2 flex flex-col overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">接收消息 {running && messages.length > 0 && <span className="text-xs text-muted-foreground">({messages.length})</span>}</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto px-4 pb-4">
            {!running ? (
              <div className="space-y-3 text-xs text-muted-foreground">
                <p>1. 选择 Broker 类型</p>
                <p>2. 配置连接信息（主机、端口、用户名、密码）</p>
                <p>3. 各协议配置说明：</p>
                <ul className="list-disc pl-4 space-y-1">
                  <li><b>RabbitMQ</b> — Queue + Virtual Host</li>
                  <li><b>Kafka</b> — Topic (latest offset)</li>
                  <li><b>RocketMQ</b> — Topic + Tag + Consumer Group</li>
                  <li><b>MQTT</b> — Topic + QoS + Client ID</li>
                  <li><b>AMQP 1.0</b> — Queue/Address (Qpid JMS)</li>
                  <li><b>NATS</b> — Subject + Queue Group (可选)</li>
                  <li><b>Pulsar</b> — Topic + Subscription (Shared模式)</li>
                </ul>
                <p className="pt-2 border-t border-border">启动后，消费者会实时接收消息。</p>
                <p className="text-info">所有接收到的消息都会记录到日志面板和各协议详情中。</p>
              </div>
            ) : messages.length === 0 ? (
              <div className="flex items-center justify-center h-full text-xs text-muted-foreground">
                等待接收消息...
              </div>
            ) : (
              <div className="space-y-2">
                {messages.map((msg, i) => (
                  <div key={i} className="border border-border rounded p-2 text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-muted-foreground">
                        [{msg.brokerType}] {msg.source}
                      </span>
                      <span className="text-muted-foreground whitespace-nowrap ml-2">{msg.timestamp}</span>
                    </div>
                    {msg.content && (
                      <pre className="bg-muted/50 rounded p-1.5 overflow-x-auto text-[11px] max-h-40 overflow-y-auto">{msg.content}</pre>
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
