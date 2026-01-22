import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { createSandbox } from '@/lib/sandbox/e2b';

export async function POST(req: NextRequest) {
  try {
    const { prompt } = await req.json();

    if (!prompt) {
      return NextResponse.json(
        { error: 'Prompt is required' },
        { status: 400 }
      );
    }

    // Generate a name from the prompt (first 50 chars)
    const name = prompt.slice(0, 50) + (prompt.length > 50 ? '...' : '');

    // Create sandbox
    const sandbox = await createSandbox();
    const sandboxId = sandbox.sandboxId;

    // Create project in database
    const result = await sql`
      INSERT INTO projects (name, description, sandbox_id, sandbox_status)
      VALUES (${name}, ${prompt}, ${sandboxId}, 'active')
      RETURNING id
    `;

    const projectId = result.rows[0].id;

    return NextResponse.json({ projectId, sandboxId });
  } catch (error) {
    console.error('Failed to create project:', error);
    return NextResponse.json(
      { error: 'Failed to create project' },
      { status: 500 }
    );
  }
}
