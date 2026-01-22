'use client';

import { useMemo } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { markdown } from '@codemirror/lang-markdown';
import { oneDark } from '@codemirror/theme-one-dark';

type CodeEditorProps = {
  content: string;
  filePath: string | null;
  onChange: (value: string) => void;
};

function getLanguageExtension(filePath: string | null) {
  if (!filePath) return [];

  const ext = filePath.split('.').pop()?.toLowerCase();

  switch (ext) {
    case 'js':
    case 'jsx':
    case 'ts':
    case 'tsx':
      return [javascript({ jsx: true, typescript: ext.includes('ts') })];
    case 'py':
      return [python()];
    case 'md':
      return [markdown()];
    default:
      return [];
  }
}

export function CodeEditor({ content, filePath, onChange }: CodeEditorProps) {
  const extensions = useMemo(
    () => getLanguageExtension(filePath),
    [filePath]
  );

  if (!filePath) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground">
        Select a file to view its contents
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-3 border-b border-border">
        <h2 className="font-semibold text-sm font-mono">{filePath}</h2>
      </div>

      <div className="flex-1 overflow-hidden">
        <CodeMirror
          value={content}
          height="100%"
          theme={oneDark}
          extensions={extensions}
          onChange={onChange}
          className="h-full"
        />
      </div>
    </div>
  );
}
