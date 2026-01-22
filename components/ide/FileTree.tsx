'use client';

import { useEffect, useState } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';

type FileNode = {
  name: string;
  path: string;
  isDir: boolean;
  children?: FileNode[];
};

type FileTreeProps = {
  projectId: string;
  refreshKey: number;
  onSelectFile: (path: string) => void;
  selectedFile: string | null;
};

function FileTreeNode({
  node,
  depth,
  onSelect,
  selectedPath,
}: {
  node: FileNode;
  depth: number;
  onSelect: (path: string) => void;
  selectedPath: string | null;
}) {
  const [expanded, setExpanded] = useState(true);

  const handleClick = () => {
    if (node.isDir) {
      setExpanded(!expanded);
    } else {
      onSelect(node.path);
    }
  };

  const isSelected = node.path === selectedPath;

  return (
    <div>
      <div
        className={`flex items-center gap-1 py-1 px-2 cursor-pointer hover:bg-accent text-sm ${
          isSelected ? 'bg-accent' : ''
        }`}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
        onClick={handleClick}
      >
        {node.isDir ? (
          <span className="text-muted-foreground">
            {expanded ? '▼' : '▶'}
          </span>
        ) : (
          <span className="w-3" />
        )}
        <span className={node.isDir ? 'font-medium' : ''}>
          {node.name}
        </span>
      </div>

      {node.isDir && expanded && node.children && (
        <div>
          {node.children.map((child) => (
            <FileTreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              onSelect={onSelect}
              selectedPath={selectedPath}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function FileTree({
  projectId,
  refreshKey,
  onSelectFile,
  selectedFile,
}: FileTreeProps) {
  const [files, setFiles] = useState<FileNode[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchFiles() {
      setLoading(true);
      try {
        const res = await fetch(`/api/files?projectId=${projectId}`);
        if (res.ok) {
          const data = await res.json();
          setFiles(data.files || []);
        }
      } catch (error) {
        console.error('Failed to fetch files:', error);
      } finally {
        setLoading(false);
      }
    }
    fetchFiles();
  }, [projectId, refreshKey]);

  return (
    <div className="h-full flex flex-col border-r border-border">
      <div className="p-3 border-b border-border">
        <h2 className="font-semibold text-sm">Files</h2>
      </div>

      <ScrollArea className="flex-1">
        {loading ? (
          <div className="p-3 text-sm text-muted-foreground">Loading...</div>
        ) : files.length === 0 ? (
          <div className="p-3 text-sm text-muted-foreground">No files yet</div>
        ) : (
          <div className="py-2">
            {files.map((file) => (
              <FileTreeNode
                key={file.path}
                node={file}
                depth={0}
                onSelect={onSelectFile}
                selectedPath={selectedFile}
              />
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
