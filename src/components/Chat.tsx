import { useRef, useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Send, Sparkles } from 'lucide-react';
import { openaiService } from '@/lib/services/openai';
import { geminiService } from '@/lib/services/gemini';
import { useAppStore } from '@/lib/store';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isStreaming?: boolean;
  timestamp: number;
}

export function Chat() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { workspaces, currentWorkspaceId, currentWorkflowId } = useAppStore();

  const currentWorkspace = workspaces.find(ws => ws.id === currentWorkspaceId);
  const currentWorkflow = currentWorkspace?.workflows.find(wf => wf.id === currentWorkflowId);

  // Build a sanitized, compact context of the current workflow for AI
  const buildWorkflowContext = () => {
    if (!currentWorkflow) return 'No workflow selected';
    const sensitive = ['apikey','api_key','key','token','secret','password','auth','credential','bearer','oauth','jwt','private_key','client_secret'];
    const cleanValue = (v: any) => {
      if (v == null) return v;
      if (typeof v === 'string') return v.length > 200 ? v.slice(0,200) + '…' : v;
      if (Array.isArray(v)) return v.slice(0,5);
      if (typeof v === 'object') return null; // avoid deep, unknown blobs
      return v;
    };
    const nodes = currentWorkflow.nodes.map(n => {
      const data = n.data || {} as Record<string, any>;
      const cleaned: Record<string, any> = {};
      for (const [k, v] of Object.entries(data)) {
        const kl = k.toLowerCase();
        const isSensitive = sensitive.some(s => kl.includes(s));
        if (isSensitive) { cleaned[k] = '••••'; continue; }
        const cv = cleanValue(v);
        if (cv !== null && cv !== undefined && cv !== '') cleaned[k] = cv;
      }
      return { id: n.id, type: n.type, position: n.position, data: cleaned };
    });
    const edges = currentWorkflow.edges.map(e => ({ source: e.source, target: e.target }));
    const summary = { name: currentWorkflow.name, nodesCount: nodes.length, edgesCount: edges.length, nodes, edges };
    return `Current workflow context (sanitized):\n${JSON.stringify(summary, null, 2)}`;
  };

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages, isStreaming]);

  const send = async () => {
    const content = input.trim();
    if (!content) return;
    setInput('');

    const userMsg: ChatMessage = { id: `m-${Date.now()}`, role: 'user', content, timestamp: Date.now() };
    setMessages(prev => [...prev, userMsg]);

    const assistantMsg: ChatMessage = { id: `a-${Date.now()}`, role: 'assistant', content: '', isStreaming: true, timestamp: Date.now() };
    setMessages(prev => [...prev, assistantMsg]);

    // Build a concise system prompt that focuses on explaining current workflow
    const system = `You are AGEN8 assistant. Explain workflows clearly and answer user questions about the current workflow.
Return concise, user-friendly responses. If asked, describe nodes, edges, data flow, and how to customize.
Output format rules:
- Plain text only
- No Markdown
- No asterisks
- Use short sentences and numbered or dashed lists when helpful
- Never reveal secrets or API keys; show placeholders like •••• instead.`;

    const history = messages.map(m => ({ role: m.role, content: m.content }));
    const wfSummary = currentWorkflow ? `Workflow: ${currentWorkflow.name}\nNodes: ${currentWorkflow.nodes.length}, Edges: ${currentWorkflow.edges.length}` : 'No workflow selected';

    try {
      setIsStreaming(true);
      const msgs = [
        { role: 'system', content: system },
        ...history,
        { role: 'user', content: `${buildWorkflowContext()}\n\nUser question: ${content}` }
      ];

      const tryOpenAI = async () => {
        await openaiService.chatStream(msgs as any, (chunk: string) => {
          setMessages(prev => prev.map(m => m.id === assistantMsg.id ? { ...m, content: (m.content + chunk) } : m));
        }, { maxTokens: 700 });
      };

      const tryGemini = async () => {
        await geminiService.chatStream(msgs as any, (chunk: string) => {
          setMessages(prev => prev.map(m => m.id === assistantMsg.id ? { ...m, content: (m.content + chunk) } : m));
        }, { maxTokens: 700 });
      };

      if (provider === 'openai') {
        await tryOpenAI();
      } else if (provider === 'gemini') {
        await tryGemini();
      } else {
        try {
          await tryOpenAI();
        } catch (e) {
          if (geminiService.isConfigured()) {
            await tryGemini();
          } else {
            throw e;
          }
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      setMessages(prev => prev.map(m => m.id === assistantMsg.id ? { ...m, content: `Error: ${msg}` } : m));
    } finally {
      setMessages(prev => prev.map(m => m.id === assistantMsg.id ? { ...m, isStreaming: false } : m));
      setIsStreaming(false);
    }
  };

  const [provider, setProvider] = useState<'auto' | 'openai' | 'gemini'>('auto');
  const disabled = !openaiService.isConfigured() && !geminiService.isConfigured();

  return (
    <div className="h-full flex flex-col">
      {/* Top controls */}
      <div className="border-b border-border p-2 flex items-center gap-2">
        <div className="text-xs text-muted-foreground">Provider</div>
        <div className="flex items-center gap-1 text-xs">
          <button className={`px-2 py-1 rounded ${provider==='auto' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`} onClick={() => setProvider('auto')}>Auto</button>
          <button className={`px-2 py-1 rounded ${provider==='openai' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`} onClick={() => setProvider('openai')}>OpenAI</button>
          <button className={`px-2 py-1 rounded ${provider==='gemini' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`} onClick={() => setProvider('gemini')}>Gemini</button>
        </div>
        <div className="ml-auto">
          <button
            className="px-2 py-1 text-xs rounded bg-secondary text-secondary-foreground"
            onClick={() => {
              // Dispatch a simple custom event others can listen to (e.g., to open builder panel)
              const ev = new CustomEvent('AGEN8_OPEN_COPILOT', { detail: { source: 'chat', ts: Date.now() } });
              window.dispatchEvent(ev);
            }}
          >Copilot</button>
        </div>
      </div>

      {/* Messages */}
      <ScrollArea ref={scrollAreaRef as any} className="flex-1 p-4 [&>[data-radix-scroll-area-scrollbar]]:hidden">
        <div className="space-y-3">
          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <Card className={`max-w-[85%] p-3 ${m.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-card'}`}>
                <div className="flex items-start gap-2">
                  {m.role === 'assistant' && <Sparkles className="w-4 h-4 text-primary mt-0.5" />}
                  <div className="text-sm whitespace-pre-wrap">
                    {m.content}
                    {m.isStreaming && <span className="inline-block w-2 h-4 bg-current animate-pulse ml-1" />}
                  </div>
                </div>
                <span className={`text-xs mt-2 block ${m.role === 'user' ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                  {new Date(m.timestamp).toLocaleTimeString()}
                </span>
              </Card>
            </div>
          ))}
          {!messages.length && (
            <div className="h-full p-4 flex items-center justify-center text-muted-foreground">
              <div className="text-center">
                <Sparkles className="mx-auto mb-2 opacity-50" />
                <p>Ask anything about your workflow.</p>
                <p className="text-xs mt-1">Add your OpenAI or Gemini key in .env.local to enable chat.</p>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input */}
      <div className="p-4 border-t border-border">
        <div className="flex gap-2">
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={disabled ? 'Configure an AI API key to use chat' : 'Ask about the workflow...'}
            className="min-h-[60px] resize-none pr-12"
            disabled={disabled || isStreaming}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
          <Button onClick={send} disabled={!input.trim() || disabled || isStreaming} className="px-4 py-2 h-auto min-h-[60px]">
            {isStreaming ? <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div> : <Send className="w-4 h-4" />}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default Chat;