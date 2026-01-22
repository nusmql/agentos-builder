import { sql } from '@vercel/postgres';

export { sql };

export type Project = {
  id: string;
  name: string;
  description: string | null;
  sandbox_id: string | null;
  sandbox_status: 'active' | 'inactive' | 'error';
  files_snapshot: Record<string, string> | null;
  llm_provider: 'anthropic' | 'openai';
  created_at: Date;
  updated_at: Date;
};

export type ChatMessage = {
  id: string;
  project_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  tool_calls: unknown[] | null;
  mode: 'edit' | 'preview';
  created_at: Date;
};

export type Upload = {
  id: string;
  project_id: string;
  filename: string;
  file_type: string | null;
  storage_url: string | null;
  created_at: Date;
};
