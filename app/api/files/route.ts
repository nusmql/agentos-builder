import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { getSandbox } from '@/lib/sandbox/e2b';

type FileNode = {
  name: string;
  path: string;
  isDir: boolean;
  children?: FileNode[];
};

async function buildFileTree(sandbox: any, path: string): Promise<FileNode[]> {
  try {
    const files = await sandbox.filesystem.list(path);
    const nodes: FileNode[] = [];

    for (const file of files) {
      const fullPath = path === '/' ? `/${file.name}` : `${path}/${file.name}`;
      const node: FileNode = {
        name: file.name,
        path: fullPath,
        isDir: file.isDir,
      };

      if (file.isDir) {
        node.children = await buildFileTree(sandbox, fullPath);
      }

      nodes.push(node);
    }

    return nodes.sort((a, b) => {
      // Directories first, then alphabetical
      if (a.isDir && !b.isDir) return -1;
      if (!a.isDir && b.isDir) return 1;
      return a.name.localeCompare(b.name);
    });
  } catch (error) {
    console.error('Error building file tree:', error);
    return [];
  }
}

export async function GET(req: NextRequest) {
  try {
    const projectId = req.nextUrl.searchParams.get('projectId');
    const path = req.nextUrl.searchParams.get('path') || '/';

    if (!projectId) {
      return NextResponse.json({ error: 'Project ID required' }, { status: 400 });
    }

    // Get sandbox ID from project
    const result = await sql`
      SELECT sandbox_id FROM projects WHERE id = ${projectId}
    `;

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const sandbox = await getSandbox(result.rows[0].sandbox_id);
    if (!sandbox) {
      return NextResponse.json({ error: 'Sandbox not available' }, { status: 503 });
    }

    const tree = await buildFileTree(sandbox, path);
    return NextResponse.json({ files: tree });
  } catch (error) {
    console.error('Files API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
