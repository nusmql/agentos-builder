'use client';

import { useEffect, useRef } from 'react';
import { useChat } from 'ai/react';
import { type Message } from 'ai';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';
import { Plus, Link2, FolderUp, ArrowUp } from 'lucide-react';

type CoderPanelProps = {
  projectId: string;
  initialPrompt: string | null;
  onFileChange: () => void;
  readOnly?: boolean;
  provider?: 'anthropic' | 'openai';
};

type ToolInvocation = {
  toolName: string;
  state: string;
  args?: { path?: string; content?: string; command?: string };
};

type MessageWithTools = Message & {
  toolInvocations?: ToolInvocation[];
};

export function CoderPanel({
  projectId,
  initialPrompt,
  onFileChange,
  readOnly = false,
  provider = 'anthropic',
}: CoderPanelProps) {
  const initialSent = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { messages, input, setInput, handleSubmit, isLoading, error, reload } = useChat({
    api: '/api/chat',
    body: { projectId, provider },
    onFinish: (message: Message) => {
      // Check if any file-modifying tools were used
      const toolCalls = (message as MessageWithTools).toolInvocations;
      if (toolCalls?.some((t: ToolInvocation) =>
        ['writeFile', 'createDir', 'deleteFile'].includes(t.toolName)
      )) {
        onFileChange();
      }
    },
  });

  // Send initial prompt on mount
  useEffect(() => {
    if (initialPrompt && !initialSent.current && messages.length === 0) {
      initialSent.current = true;
      setInput(initialPrompt);
      // Trigger submit after state update
      setTimeout(() => {
        const form = document.getElementById('coder-form') as HTMLFormElement;
        form?.requestSubmit();
      }, 100);
    }
  }, [initialPrompt, messages.length, setInput]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="h-full flex flex-col border-r border-border">
      <div className="p-3 border-b border-border">
        <h2 className="font-semibold text-sm">Coder AI</h2>
        {readOnly && (
          <span className="text-xs text-muted-foreground">(read-only)</span>
        )}
      </div>

      <ScrollArea className="flex-1 p-3" ref={scrollRef}>
        <div className="space-y-4">
          {messages.map((message: Message) => (
            <div key={message.id}>
              {message.role === 'user' ? (
                <div className="text-sm text-muted-foreground mb-2">
                  <span className="font-medium">You:</span> {message.content}
                </div>
              ) : (
                <div className="space-y-2">
                  {/* Show thinking/content */}
                  {message.content && (
                    <div className="text-sm whitespace-pre-wrap">
                      {message.content}
                    </div>
                  )}

                  {/* Show tool calls */}
                  {(message as MessageWithTools).toolInvocations?.map((tool: ToolInvocation, i: number) => (
                    <Card key={i} className="p-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className={tool.state === 'result' ? 'text-green-500' : 'text-yellow-500'}>
                          {tool.state === 'result' ? '✓' : '⋯'}
                        </span>
                        <span className="font-mono">{tool.toolName}</span>
                        {tool.args?.path && (
                          <span className="text-muted-foreground">{tool.args.path}</span>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          ))}

          {isLoading && (
            <div className="text-sm text-muted-foreground">Thinking...</div>
          )}

          {error && (
            <Card className="p-3 bg-destructive/10 border-destructive">
              <div className="text-sm text-destructive">{error.message}</div>
              <Button variant="outline" size="sm" onClick={() => reload()} className="mt-2">
                Retry
              </Button>
            </Card>
          )}
        </div>
      </ScrollArea>

      {!readOnly && (
        <form
          id="coder-form"
          onSubmit={handleSubmit}
          className="p-3 border-t border-border"
        >
          <div className="flex items-center gap-2 bg-muted/50 rounded-lg px-2 py-1">
            {/* Left icon buttons */}
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0">
              <Plus className="h-4 w-4" />
            </Button>
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0">
              <Link2 className="h-4 w-4" />
            </Button>
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" title="Upload skill package (.skill or .zip)">
              <FolderUp className="h-4 w-4" />
            </Button>

            {/* Input field */}
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Describe the skill you want to build..."
              disabled={isLoading}
              className="flex-1 border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0"
            />

            {/* Send button */}
            <Button
              type="submit"
              size="icon"
              disabled={isLoading || !input.trim()}
              className="h-8 w-8 shrink-0 rounded-full"
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
