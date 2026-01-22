'use client';

import { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CoderPanel } from '@/components/ide/CoderPanel';
import { FileTree } from '@/components/ide/FileTree';
import { CodeEditor } from '@/components/ide/CodeEditor';
import { PreviewChat } from '@/components/ide/PreviewChat';
import { ModeToggle } from '@/components/ide/ModeToggle';
import { Button } from '@/components/ui/button';
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable';

export default function ProjectPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const projectId = params.id as string;
  const initialPrompt = searchParams.get('prompt');

  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string>('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [provider, setProvider] = useState<'anthropic' | 'openai'>('anthropic');
  const [projectName, setProjectName] = useState<string>('Loading...');

  // Fetch project details
  useEffect(() => {
    fetch(`/api/project/${projectId}`)
      .then(res => res.json())
      .then(data => {
        if (data.name) {
          setProjectName(data.name);
        }
      })
      .catch(() => setProjectName('Project'));
  }, [projectId]);

  // Load file content when selected
  useEffect(() => {
    if (selectedFile) {
      fetch(`/api/content?projectId=${projectId}&path=${encodeURIComponent(selectedFile)}`)
        .then(res => res.json())
        .then(data => {
          if (data.content !== undefined) {
            setFileContent(data.content);
          }
        })
        .catch(console.error);
    }
  }, [selectedFile, projectId, refreshKey]);

  const refreshFiles = () => {
    setRefreshKey(k => k + 1);
  };

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="h-14 border-b border-border px-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link href="/">
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
              <span className="text-lg">&lt;</span>
            </Button>
          </Link>
          {/* Skill Badge */}
          <span className="bg-blue-600 text-white text-xs font-medium px-2 py-0.5 rounded">
            skill
          </span>
          <h1 className="font-semibold truncate max-w-[300px]" title={projectName}>
            {projectName}
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as 'anthropic' | 'openai')}
            className="h-8 px-2 rounded-md border border-input bg-background text-sm"
          >
            <option value="anthropic">Claude</option>
            <option value="openai">GPT-4</option>
          </select>
          <ModeToggle mode={mode} onModeChange={setMode} />
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden">
        {mode === 'edit' ? (
          <ResizablePanelGroup direction="horizontal">
            {/* Coder Panel */}
            <ResizablePanel defaultSize={30} minSize={20}>
              <CoderPanel
                projectId={projectId}
                initialPrompt={initialPrompt}
                onFileChange={refreshFiles}
                provider={provider}
              />
            </ResizablePanel>

            <ResizableHandle />

            {/* File Tree */}
            <ResizablePanel defaultSize={20} minSize={15}>
              <FileTree
                projectId={projectId}
                refreshKey={refreshKey}
                onSelectFile={setSelectedFile}
                selectedFile={selectedFile}
              />
            </ResizablePanel>

            <ResizableHandle />

            {/* Code Editor */}
            <ResizablePanel defaultSize={50} minSize={30}>
              <CodeEditor
                content={fileContent}
                filePath={selectedFile}
                onChange={setFileContent}
              />
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : (
          <ResizablePanelGroup direction="horizontal">
            {/* Coder Panel (read-only) */}
            <ResizablePanel defaultSize={30} minSize={20}>
              <CoderPanel
                projectId={projectId}
                initialPrompt={null}
                onFileChange={refreshFiles}
                readOnly
                provider={provider}
              />
            </ResizablePanel>

            <ResizableHandle />

            {/* Preview Chat */}
            <ResizablePanel defaultSize={70} minSize={40}>
              <PreviewChat projectId={projectId} />
            </ResizablePanel>
          </ResizablePanelGroup>
        )}
      </div>
    </div>
  );
}
