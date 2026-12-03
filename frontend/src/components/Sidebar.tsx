import { cn } from "@/lib/utils";
import { Globe, Cable, FileText, Radio, Database, ScrollText } from "lucide-react";

const protocols = [
  { id: 'http', label: 'HTTP', icon: Globe },
  { id: 'tcp', label: 'TCP', icon: Cable },
  { id: 'webservice', label: 'WebService', icon: FileText },
  { id: 'mq', label: 'MQ', icon: Radio },
  { id: 'database', label: 'Database', icon: Database },
  { id: 'log', label: '日志面板', icon: ScrollText },
];

interface SidebarProps {
  activeProtocol: string;
  onSelect: (id: string) => void;
}

export function Sidebar({ activeProtocol, onSelect }: SidebarProps) {
  return (
    <div className="w-52 bg-card border-r border-border flex flex-col h-full">
      <div className="p-4 border-b border-border">
        <h1 className="text-sm font-bold text-foreground flex items-center gap-2">
          <span className="text-primary">⚡</span> ESB Test Tool
        </h1>
        <p className="text-xs text-muted-foreground mt-1">多协议收发测试</p>
      </div>
      <nav className="flex-1 p-2 space-y-1">
        {protocols.map(p => {
          const Icon = p.icon;
          return (
            <button
              key={p.id}
              onClick={() => onSelect(p.id)}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-all",
                activeProtocol === p.id
                  ? "bg-primary/20 text-primary font-medium"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              <Icon className="w-4 h-4" />
              {p.label}
            </button>
          );
        })}
      </nav>
      <div className="p-3 border-t border-border">
        <p className="text-xs text-muted-foreground">v1.0.0</p>
      </div>
    </div>
  );
}
