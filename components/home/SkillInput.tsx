'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Plus, Link2, FolderUp, ArrowUp, X, FileText } from 'lucide-react';

type UploadedFile = {
  id: string;
  name: string;
  file: File;
};

export function SkillInput() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selectedFiles = e.target.files;
    if (!selectedFiles) return;

    const newFiles: UploadedFile[] = Array.from(selectedFiles).map((file) => ({
      id: crypto.randomUUID(),
      name: file.name,
      file,
    }));

    setFiles((prev) => [...prev, ...newFiles]);
    // Reset input so same file can be selected again
    e.target.value = '';
  }

  function removeFile(id: string) {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    // Remove the file chip from the editor
    const chip = editorRef.current?.querySelector(`[data-file-id="${id}"]`);
    if (chip) {
      chip.remove();
    }
  }

  // Insert file chips at cursor position
  useEffect(() => {
    if (files.length === 0 || !editorRef.current) return;

    // Find files that don't have chips yet
    const newFiles = files.filter(
      (f) => !editorRef.current?.querySelector(`[data-file-id="${f.id}"]`)
    );

    if (newFiles.length === 0) return;

    // Get cursor position
    const selection = window.getSelection();
    let insertAtCursor = selection && selection.rangeCount > 0 && editorRef.current.contains(selection.anchorNode);

    let lastChip: HTMLElement | null = null;

    newFiles.forEach((file, index) => {
      // Create compact inline file chip
      const chip = document.createElement('span');
      chip.contentEditable = 'false';
      chip.dataset.fileId = file.id;
      chip.style.cssText = 'display:inline-flex;align-items:center;gap:2px;padding:0 4px;margin:0 2px;background:rgba(255,255,255,0.1);border-radius:3px;font-size:12px;line-height:1.4;vertical-align:baseline;cursor:default;';
      chip.innerHTML = `<span class="delete-btn" data-delete-id="${file.id}" style="display:none;cursor:pointer;color:#888;margin-right:1px;">&times;</span><span style="opacity:0.7;">@</span><span style="max-width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${file.name}</span>`;

      // Show/hide delete button on hover
      chip.addEventListener('mouseenter', () => {
        const del = chip.querySelector('.delete-btn') as HTMLElement;
        if (del) del.style.display = 'inline';
      });
      chip.addEventListener('mouseleave', () => {
        const del = chip.querySelector('.delete-btn') as HTMLElement;
        if (del) del.style.display = 'none';
      });

      // Add click handler for delete button
      const deleteBtn = chip.querySelector('.delete-btn');
      if (deleteBtn) {
        deleteBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const fileId = (e.currentTarget as HTMLElement).dataset.deleteId;
          if (fileId) {
            removeFile(fileId);
          }
        });
      }

      // Insert at cursor position for first file, then after previous chip
      if (index === 0 && insertAtCursor) {
        const range = selection!.getRangeAt(0);
        range.insertNode(chip);
      } else if (lastChip) {
        // Insert after the last chip's space
        lastChip.nextSibling?.after(chip);
      } else {
        editorRef.current!.appendChild(chip);
      }

      // Add a space after the chip
      const space = document.createTextNode(' ');
      chip.after(space);

      lastChip = chip;
    });

    // Move cursor to after the last inserted chip
    if (lastChip && lastChip.nextSibling) {
      const range = document.createRange();
      range.setStartAfter(lastChip.nextSibling);
      range.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }

    // Focus back to editor
    editorRef.current.focus();
  }, [files]);

  function getPromptText(): string {
    if (!editorRef.current) return '';
    // Get text content, replacing file chips with their filenames
    let text = '';
    editorRef.current.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        text += node.textContent;
      } else if (node instanceof HTMLElement && node.dataset.fileId) {
        // Skip file chips in text extraction - files are sent separately
        text += ' ';
      }
    });
    return text.trim();
  }

  async function handleSubmit() {
    const prompt = getPromptText();
    if (!prompt || loading) return;

    setLoading(true);
    try {
      // Create FormData with prompt and files
      const formData = new FormData();
      formData.append('prompt', prompt);
      files.forEach((f) => {
        formData.append('files', f.file);
      });

      const res = await fetch('/api/project/create', {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        router.push(`/project/${data.projectId}?prompt=${encodeURIComponent(prompt)}`);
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
      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        multiple
        className="hidden"
        accept=".skill,.zip,.py,.js,.ts,.json,.md,.txt,.csv,.pdf"
      />

      {/* Contenteditable input area with inline file chips */}
      <div className="min-h-[120px] mb-4 p-3 rounded-md border border-input bg-background">
        <div
          ref={editorRef}
          contentEditable
          className="w-full min-h-[80px] outline-none text-sm leading-relaxed"
          data-placeholder="Build a PDF summarizer that extracts key points and generates a concise summary..."
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.metaKey) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          style={{
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
          suppressContentEditableWarning
        />
        <style jsx>{`
          [contenteditable]:empty:before {
            content: attr(data-placeholder);
            color: #666;
            pointer-events: none;
          }
        `}</style>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 relative group"
            onClick={() => fileInputRef.current?.click()}
          >
            <Plus className="h-4 w-4" />
            <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs bg-popover border rounded shadow-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
              Add reference files
            </span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 relative group"
          >
            <Link2 className="h-4 w-4" />
            <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs bg-popover border rounded shadow-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
              Add URL reference
            </span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 relative group"
            onClick={() => fileInputRef.current?.click()}
          >
            <FolderUp className="h-4 w-4" />
            <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs bg-popover border rounded shadow-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
              Upload skill package (.skill or .zip)
            </span>
          </Button>
        </div>

        <Button
          onClick={handleSubmit}
          disabled={loading}
          size="icon"
          className="h-9 w-9 rounded-full relative group"
        >
          <ArrowUp className="h-4 w-4" />
          <span className="absolute bottom-full right-0 mb-2 px-2 py-1 text-xs bg-popover border rounded shadow-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
            Create skill (⌘+Enter)
          </span>
        </Button>
      </div>
    </Card>
  );
}
