'use client';

import { useRef, useEffect } from 'react';
import { useChat } from 'ai/react';
import type { Message } from 'ai';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';

type PreviewChatProps = {
  projectId: string;
};

export function PreviewChat({ projectId }: PreviewChatProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const { messages, input, setInput, handleSubmit, isLoading } = useChat({
    api: '/api/skill/run',
    body: { projectId },
  });

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="h-full flex flex-col">
      <div className="p-3 border-b border-border">
        <h2 className="font-semibold text-sm">Test Your Skill</h2>
        <p className="text-xs text-muted-foreground">
          Chat with your skill to test how it works
        </p>
      </div>

      <ScrollArea className="flex-1 p-4" ref={scrollRef}>
        <div className="max-w-2xl mx-auto space-y-4">
          {messages.length === 0 && (
            <div className="text-center text-muted-foreground py-8">
              <p>Send a message to test your skill</p>
              <p className="text-sm mt-2">
                Try asking it to do what you built it for
              </p>
            </div>
          )}

          {messages.map((message: Message) => (
            <Card
              key={message.id}
              className={`p-4 ${
                message.role === 'user'
                  ? 'bg-primary text-primary-foreground ml-8'
                  : 'bg-muted mr-8'
              }`}
            >
              <div className="text-xs font-medium mb-1 opacity-70">
                {message.role === 'user' ? 'You' : 'Skill'}
              </div>
              <div className="text-sm whitespace-pre-wrap">
                {message.content}
              </div>
            </Card>
          ))}

          {isLoading && (
            <Card className="p-4 bg-muted mr-8">
              <div className="text-xs font-medium mb-1 opacity-70">Skill</div>
              <div className="text-sm text-muted-foreground">Thinking...</div>
            </Card>
          )}
        </div>
      </ScrollArea>

      <form onSubmit={handleSubmit} className="p-4 border-t border-border">
        <div className="max-w-2xl mx-auto flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Test your skill..."
            disabled={isLoading}
            className="flex-1"
          />
          <Button type="submit" disabled={isLoading || !input.trim()}>
            Send
          </Button>
        </div>
      </form>
    </div>
  );
}
