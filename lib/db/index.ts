import { Pool, QueryResult } from 'pg';

// Create pool with connection string from environment
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://agentos:agentos_dev@localhost:5432/agentos',
});

// SQL template tag function for tagged template literals
export function sql(strings: TemplateStringsArray, ...values: unknown[]): Promise<QueryResult> {
  // Build parameterized query
  let query = '';
  const params: unknown[] = [];

  strings.forEach((str, i) => {
    query += str;
    if (i < values.length) {
      params.push(values[i]);
      query += `$${params.length}`;
    }
  });

  return pool.query(query, params);
}

// For raw queries
export async function query(text: string, params?: unknown[]): Promise<QueryResult> {
  return pool.query(text, params);
}

// Get pool for advanced usage
export function getPool(): Pool {
  return pool;
}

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
