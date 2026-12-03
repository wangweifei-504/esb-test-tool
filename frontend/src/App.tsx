import { useState, useEffect } from "react";
import { Sidebar } from "@/components/Sidebar";
import { HttpModule } from "@/components/http/HttpModule";
import { HttpServerModule } from "@/components/http/HttpServerModule";
import { TcpModule } from "@/components/tcp/TcpModule";
import { TcpServerModule } from "@/components/tcp/TcpServerModule";
import { WebServiceModule } from "@/components/webservice/WebServiceModule";
import { WebServiceServerModule } from "@/components/webservice/WebServiceServerModule";
import { MqModule } from "@/components/mq/MqModule";
import { MqConsumerModule } from "@/components/mq/MqConsumerModule";
import { DatabaseModule } from "@/components/database/DatabaseModule";
import { LogPanel } from "@/components/log/LogPanel";
import { cn } from "@/lib/utils";
import { loadSavedConfig, saveConfig } from "@/lib/usePersistence";

type Direction = 'client' | 'server';
type Protocol = 'http' | 'tcp' | 'webservice' | 'mq' | 'database' | 'log';

function loadSavedState() {
  const saved = loadSavedConfig('app_state');
  if (saved) {
    return { protocol: saved.protocol || 'http', direction: saved.direction || 'client' };
  }
  return { protocol: 'http' as Protocol, direction: 'client' as Direction };
}

export default function App() {
  const initial = loadSavedState();
  const [activeProtocol, setActiveProtocol] = useState<Protocol>(initial.protocol);
  const [direction, setDirection] = useState<Direction>(initial.direction);

  useEffect(() => {
    saveConfig('app_state', { protocol: activeProtocol, direction });
  }, [activeProtocol, direction]);

  const renderModule = () => {
    if (activeProtocol === 'log') return <LogPanel />;
    
    if (direction === 'client') {
      switch (activeProtocol) {
        case 'http': return <HttpModule />;
        case 'tcp': return <TcpModule />;
        case 'webservice': return <WebServiceModule />;
        case 'mq': return <MqModule />;
        case 'database': return <DatabaseModule />;
        default: return <HttpModule />;
      }
    } else {
      switch (activeProtocol) {
        case 'http': return <HttpServerModule />;
        case 'tcp': return <TcpServerModule />;
        case 'webservice': return <WebServiceServerModule />;
        case 'mq': return <MqConsumerModule />;
        default: return <HttpServerModule />;
      }
    }
  };

  const showServerToggle = activeProtocol !== 'database' && activeProtocol !== 'log';

  return (
    <div className="h-screen w-screen flex bg-background overflow-hidden">
      <Sidebar activeProtocol={activeProtocol} onSelect={setActiveProtocol} />
      <main className="flex-1 flex flex-col overflow-hidden">
        {showServerToggle && (
          <div className="flex items-center gap-2 p-2 border-b border-border bg-card/50">
            <div className="flex bg-background rounded-md p-1 border border-border">
              <button
                onClick={() => setDirection('client')}
                className={cn(
                  "px-4 py-1.5 text-sm rounded transition-all",
                  direction === 'client'
                    ? "bg-primary text-primary-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                客户端 (发送)
              </button>
              <button
                onClick={() => setDirection('server')}
                className={cn(
                  "px-4 py-1.5 text-sm rounded transition-all",
                  direction === 'server'
                    ? "bg-primary text-primary-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                服务端 (接收)
              </button>
            </div>
            <span className="text-xs text-muted-foreground ml-2">
              {direction === 'client' ? '作为客户端发送请求' : '作为服务端接收请求'}
            </span>
          </div>
        )}
        {renderModule()}
      </main>
    </div>
  );
}