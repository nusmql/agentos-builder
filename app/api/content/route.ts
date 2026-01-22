import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { getSandbox } from '@/lib/sandbox/e2b';

export async function GET(req: NextRequest) {
  try {
    const projectId = req.nextUrl.searchParams.get('projectId');
    const path = req.nextUrl.searchParams.get('path');

    if (!projectId || !path) {
      return NextResponse.json(
        { error: 'Project ID and path required' },
        { status: 400 }
      );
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

    const content = await sandbox.filesystem.read(path);
    return NextResponse.json({ content, path });
  } catch (error) {
    console.error('Content API error:', error);
    return NextResponse.json({ error: 'Failed to read file' }, { status: 500 });
  }
}
