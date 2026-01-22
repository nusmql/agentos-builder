import { NextRequest } from 'next/server';
import { streamText } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { openai } from '@ai-sdk/openai';
import { sql } from '@/lib/db';
import { getSandbox } from '@/lib/sandbox/e2b';
import { createAgentTools } from '@/lib/agent/tools';
import { CODER_AGENT_SYSTEM_PROMPT } from '@/lib/agent/prompts';

export async function POST(req: NextRequest) {
  try {
    const { messages, projectId, provider = 'anthropic' } = await req.json();

    // Get project and sandbox
    const projectResult = await sql`
      SELECT sandbox_id, llm_provider FROM projects WHERE id = ${projectId}
    `;

    if (projectResult.rows.length === 0) {
      return new Response('Project not found', { status: 404 });
    }

    const { sandbox_id } = projectResult.rows[0];
    const sandbox = await getSandbox(sandbox_id);

    if (!sandbox) {
      return new Response('Sandbox not available', { status: 503 });
    }

    // Select model based on provider
    const model = provider === 'openai'
      ? openai('gpt-4-turbo')
      : anthropic('claude-3-5-sonnet-20241022');

    // Create tools
    const tools = createAgentTools(sandbox);

    // Stream response
    const result = await streamText({
      model,
      system: CODER_AGENT_SYSTEM_PROMPT,
      messages,
      tools,
      maxToolRoundtrips: 10, // Allow multiple tool calls
    });

    return result.toDataStreamResponse();
  } catch (error) {
    console.error('Chat API error:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : '';
    console.error('Error details:', errorMessage, errorStack);
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
