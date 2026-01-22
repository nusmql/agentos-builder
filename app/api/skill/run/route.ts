import { NextRequest } from 'next/server';
import { streamText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { sql } from '@/lib/db';
import { getSandbox } from '@/lib/sandbox/e2b';
import { SKILL_RUNNER_SYSTEM_PROMPT } from '@/lib/agent/prompts';

const BASE_PATH = '/home/user';

export async function POST(req: NextRequest) {
  try {
    const { messages, projectId } = await req.json();

    // Get project and sandbox
    const projectResult = await sql`
      SELECT sandbox_id FROM projects WHERE id = ${projectId}
    `;

    if (projectResult.rows.length === 0) {
      return new Response('Project not found', { status: 404 });
    }

    const sandbox = await getSandbox(projectResult.rows[0].sandbox_id);
    if (!sandbox) {
      return new Response('Sandbox not available', { status: 503 });
    }

    // Read SKILL.md to understand the skill
    let skillDescription = '';
    try {
      skillDescription = await sandbox.files.read(`${BASE_PATH}/SKILL.md`);
    } catch {
      skillDescription = 'No SKILL.md found';
    }

    // Read main script to understand capabilities
    let mainScript = '';
    try {
      const files = await sandbox.files.list(`${BASE_PATH}/scripts`);
      const mainFile = files.find((f: { name: string }) => f.name === 'main.py' || f.name === 'main.js');
      if (mainFile) {
        mainScript = await sandbox.files.read(`${BASE_PATH}/scripts/${mainFile.name}`);
      }
    } catch {
      // No scripts found
    }

    const systemPrompt = `${SKILL_RUNNER_SYSTEM_PROMPT}

## Skill Description (SKILL.md):
${skillDescription}

## Main Script:
${mainScript}

When the user asks you to do something, simulate what the skill would do based on the code.
If the skill would need to run Python/JS code, describe what it would output.`;

    const result = await streamText({
      model: openai('gpt-4-turbo'),
      system: systemPrompt,
      messages,
    });

    return result.toDataStreamResponse();
  } catch (error) {
    console.error('Skill run error:', error);
    return new Response('Internal server error', { status: 500 });
  }
}
