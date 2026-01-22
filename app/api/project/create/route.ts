import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { createSandbox } from '@/lib/sandbox/e2b';

const UPLOADS_PATH = '/home/user/uploads';

export async function POST(req: NextRequest) {
  try {
    // Handle both FormData and JSON requests
    const contentType = req.headers.get('content-type') || '';
    let prompt: string;
    let files: File[] = [];

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      prompt = formData.get('prompt') as string;
      files = formData.getAll('files') as File[];
    } else {
      const json = await req.json();
      prompt = json.prompt;
    }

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

    // Upload files to sandbox if any
    const uploadedFiles: string[] = [];
    if (files.length > 0) {
      // Create uploads directory
      await sandbox.files.write(`${UPLOADS_PATH}/.keep`, '');

      for (const file of files) {
        const arrayBuffer = await file.arrayBuffer();
        const content = new Uint8Array(arrayBuffer);
        const filePath = `${UPLOADS_PATH}/${file.name}`;
        await sandbox.files.write(filePath, content);
        uploadedFiles.push(filePath);
      }
    }

    // Create project in database
    const result = await sql`
      INSERT INTO projects (name, description, sandbox_id, sandbox_status)
      VALUES (${name}, ${prompt}, ${sandboxId}, 'active')
      RETURNING id
    `;

    const projectId = result.rows[0].id;

    return NextResponse.json({ projectId, sandboxId, uploadedFiles });
  } catch (error) {
    console.error('Failed to create project:', error);
    return NextResponse.json(
      { error: 'Failed to create project' },
      { status: 500 }
    );
  }
}
