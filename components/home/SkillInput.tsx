'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';

export function SkillInput() {
  const router = useRouter();
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    if (!prompt.trim() || loading) return;

    setLoading(true);
    try {
      const res = await fetch('/api/project/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: prompt.trim() }),
      });

      if (res.ok) {
        const data = await res.json();
        router.push(`/project/${data.projectId}?prompt=${encodeURIComponent(prompt.trim())}`);
      } else {
        console.error('Failed to create project');
      }
    } catch (error) {
      console.error('Error creating project:', error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="p-6">
      <Textarea
        placeholder="Build a PDF summarizer that extracts key points and generates a concise summary..."
        className="min-h-[120px] resize-none mb-4"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.metaKey) {
            handleSubmit();
          }
        }}
      />

      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled>
            + Upload
          </Button>
          <Button variant="outline" size="sm" disabled>
            .skill
          </Button>
        </div>

        <Button
          onClick={handleSubmit}
          disabled={!prompt.trim() || loading}
        >
          {loading ? 'Creating...' : 'Run →'}
        </Button>
      </div>
    </Card>
  );
}
