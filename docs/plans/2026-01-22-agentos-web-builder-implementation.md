# AgentOS Web Builder - Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a browser-based IDE where users describe skills in natural language, a Coder Agent builds them in E2B sandbox, and users can test them in Preview mode.

**Architecture:** Next.js 14 App Router with API routes for chat/files/content. Vercel AI SDK streams LLM responses with tool-calling. E2B provides isolated sandboxes per project. Vercel Postgres stores project state.

**Tech Stack:** Next.js 14, TypeScript, Tailwind CSS, shadcn/ui, CodeMirror 6, Vercel AI SDK, E2B SDK, Vercel Postgres

---

## Phase 1: Foundation

### Task 1.1: Initialize Next.js Project

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.js`, `tailwind.config.ts`, etc.

**Step 1: Create Next.js project with TypeScript and Tailwind**

```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir=false --import-alias="@/*" --use-npm
```

Expected: Project scaffolded with App Router structure

**Step 2: Verify project runs**

```bash
npm run dev
```

Expected: Dev server starts on localhost:3000

**Step 3: Commit**

```bash
git init
git add .
git commit -m "chore: initialize Next.js 14 project with TypeScript and Tailwind"
```

---

### Task 1.2: Install Core Dependencies

**Files:**
- Modify: `package.json`

**Step 1: Install AI and sandbox dependencies**

```bash
npm install ai @ai-sdk/anthropic @ai-sdk/openai @e2b/code-interpreter zod
```

**Step 2: Install database dependencies**

```bash
npm install @vercel/postgres
```

**Step 3: Install UI dependencies**

```bash
npm install @codemirror/lang-javascript @codemirror/lang-python @codemirror/lang-markdown @codemirror/theme-one-dark codemirror @uiw/react-codemirror
```

**Step 4: Install utility dependencies**

```bash
npm install uuid nanoid
npm install -D @types/uuid
```

**Step 5: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add AI, sandbox, database, and UI dependencies"
```

---

### Task 1.3: Setup shadcn/ui

**Files:**
- Create: `components.json`, `lib/utils.ts`, `components/ui/*`

**Step 1: Initialize shadcn/ui**

```bash
npx shadcn@latest init -d
```

Select: New York style, Zinc color, CSS variables yes

**Step 2: Add essential components**

```bash
npx shadcn@latest add button card input textarea scroll-area tabs dialog tooltip resizable separator
```

**Step 3: Commit**

```bash
git add .
git commit -m "chore: setup shadcn/ui with essential components"
```

---

### Task 1.4: Create Environment Configuration

**Files:**
- Create: `.env.local`, `.env.example`

**Step 1: Create .env.example**

```bash
# Create .env.example (committed to repo)
```

Write to `.env.example`:

```env
# LLM Providers
ANTHROPIC_API_KEY=your_anthropic_key
OPENAI_API_KEY=your_openai_key

# E2B Sandbox
E2B_API_KEY=your_e2b_key

# Database (Vercel Postgres)
POSTGRES_URL=your_postgres_url

# File Storage (Vercel Blob)
BLOB_READ_WRITE_TOKEN=your_blob_token
```

**Step 2: Create .env.local with actual keys**

Copy `.env.example` to `.env.local` and fill in real values (not committed)

**Step 3: Update .gitignore**

Ensure `.env.local` is in `.gitignore` (should be by default)

**Step 4: Commit**

```bash
git add .env.example .gitignore
git commit -m "chore: add environment variable configuration"
```

---

### Task 1.5: Create Database Schema

**Files:**
- Create: `lib/db/schema.sql`
- Create: `lib/db/index.ts`

**Step 1: Create schema file**

Write to `lib/db/schema.sql`:

```sql
-- Projects table
CREATE TABLE IF NOT EXISTS projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    sandbox_id VARCHAR(255),
    sandbox_status VARCHAR(50) DEFAULT 'inactive',
    files_snapshot JSONB,
    llm_provider VARCHAR(50) DEFAULT 'anthropic',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Chat messages table
CREATE TABLE IF NOT EXISTS chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL,
    content TEXT NOT NULL,
    tool_calls JSONB,
    mode VARCHAR(20) DEFAULT 'edit',
    created_at TIMESTAMP DEFAULT NOW()
);

-- Uploads table
CREATE TABLE IF NOT EXISTS uploads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    filename VARCHAR(255) NOT NULL,
    file_type VARCHAR(50),
    storage_url VARCHAR(500),
    created_at TIMESTAMP DEFAULT NOW()
);

-- Index for faster queries
CREATE INDEX IF NOT EXISTS idx_chat_messages_project ON chat_messages(project_id);
CREATE INDEX IF NOT EXISTS idx_uploads_project ON uploads(project_id);
CREATE INDEX IF NOT EXISTS idx_projects_updated ON projects(updated_at DESC);
```

**Step 2: Create database client**

Write to `lib/db/index.ts`:

```typescript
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
```

**Step 3: Commit**

```bash
git add lib/db/
git commit -m "feat: add database schema and types"
```

---

### Task 1.6: Create E2B Sandbox Helper

**Files:**
- Create: `lib/sandbox/e2b.ts`

**Step 1: Create sandbox helper**

Write to `lib/sandbox/e2b.ts`:

```typescript
import { Sandbox } from '@e2b/code-interpreter';

let sandboxCache: Map<string, Sandbox> = new Map();

export async function createSandbox(): Promise<Sandbox> {
  const sandbox = await Sandbox.create();
  return sandbox;
}

export async function getSandbox(sandboxId: string): Promise<Sandbox | null> {
  // Check cache first
  if (sandboxCache.has(sandboxId)) {
    return sandboxCache.get(sandboxId)!;
  }

  try {
    const sandbox = await Sandbox.connect(sandboxId);
    sandboxCache.set(sandboxId, sandbox);
    return sandbox;
  } catch (error) {
    console.error('Failed to connect to sandbox:', error);
    return null;
  }
}

export async function listFiles(sandbox: Sandbox, path: string = '/'): Promise<string[]> {
  try {
    const files = await sandbox.filesystem.list(path);
    return files.map(f => f.name);
  } catch (error) {
    console.error('Failed to list files:', error);
    return [];
  }
}

export async function readFile(sandbox: Sandbox, path: string): Promise<string> {
  try {
    const content = await sandbox.filesystem.read(path);
    return content;
  } catch (error) {
    console.error('Failed to read file:', error);
    return '';
  }
}

export async function writeFile(sandbox: Sandbox, path: string, content: string): Promise<boolean> {
  try {
    await sandbox.filesystem.write(path, content);
    return true;
  } catch (error) {
    console.error('Failed to write file:', error);
    return false;
  }
}

export async function closeSandbox(sandboxId: string): Promise<void> {
  const sandbox = sandboxCache.get(sandboxId);
  if (sandbox) {
    await sandbox.kill();
    sandboxCache.delete(sandboxId);
  }
}
```

**Step 2: Commit**

```bash
git add lib/sandbox/
git commit -m "feat: add E2B sandbox helper utilities"
```

---

### Task 1.7: Create Basic Layout

**Files:**
- Modify: `app/layout.tsx`
- Modify: `app/globals.css`

**Step 1: Update globals.css for dark theme**

Write to `app/globals.css`:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 240 10% 3.9%;
    --card: 0 0% 100%;
    --card-foreground: 240 10% 3.9%;
    --popover: 0 0% 100%;
    --popover-foreground: 240 10% 3.9%;
    --primary: 240 5.9% 10%;
    --primary-foreground: 0 0% 98%;
    --secondary: 240 4.8% 95.9%;
    --secondary-foreground: 240 5.9% 10%;
    --muted: 240 4.8% 95.9%;
    --muted-foreground: 240 3.8% 46.1%;
    --accent: 240 4.8% 95.9%;
    --accent-foreground: 240 5.9% 10%;
    --destructive: 0 84.2% 60.2%;
    --destructive-foreground: 0 0% 98%;
    --border: 240 5.9% 90%;
    --input: 240 5.9% 90%;
    --ring: 240 5.9% 10%;
    --radius: 0.5rem;
  }

  .dark {
    --background: 240 10% 3.9%;
    --foreground: 0 0% 98%;
    --card: 240 10% 3.9%;
    --card-foreground: 0 0% 98%;
    --popover: 240 10% 3.9%;
    --popover-foreground: 0 0% 98%;
    --primary: 0 0% 98%;
    --primary-foreground: 240 5.9% 10%;
    --secondary: 240 3.7% 15.9%;
    --secondary-foreground: 0 0% 98%;
    --muted: 240 3.7% 15.9%;
    --muted-foreground: 240 5% 64.9%;
    --accent: 240 3.7% 15.9%;
    --accent-foreground: 0 0% 98%;
    --destructive: 0 62.8% 30.6%;
    --destructive-foreground: 0 0% 98%;
    --border: 240 3.7% 15.9%;
    --input: 240 3.7% 15.9%;
    --ring: 240 4.9% 83.9%;
  }
}

@layer base {
  * {
    @apply border-border;
  }
  body {
    @apply bg-background text-foreground;
  }
}
```

**Step 2: Update layout.tsx**

Write to `app/layout.tsx`:

```typescript
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'AgentOS Web Builder',
  description: 'Build AI skills with natural language',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={inter.className}>
        <div className="min-h-screen bg-background">
          {children}
        </div>
      </body>
    </html>
  );
}
```

**Step 3: Commit**

```bash
git add app/layout.tsx app/globals.css
git commit -m "feat: setup dark theme layout"
```

---

## Phase 2: Home Page

### Task 2.1: Create Home Page Shell

**Files:**
- Modify: `app/page.tsx`

**Step 1: Create basic home page structure**

Write to `app/page.tsx`:

```typescript
import { RecentProjects } from '@/components/home/RecentProjects';
import { SkillInput } from '@/components/home/SkillInput';

export default function HomePage() {
  return (
    <div className="flex h-screen">
      {/* Sidebar - Recent Projects */}
      <aside className="w-64 border-r border-border bg-card p-4">
        <div className="mb-6">
          <h1 className="text-xl font-bold">AgentOS</h1>
          <p className="text-sm text-muted-foreground">Web Builder</p>
        </div>
        <RecentProjects />
      </aside>

      {/* Main Content - Skill Input */}
      <main className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-2xl">
          <h2 className="text-2xl font-semibold text-center mb-8">
            Describe the skill you want to build
          </h2>
          <SkillInput />
        </div>
      </main>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add app/page.tsx
git commit -m "feat: create home page shell"
```

---

### Task 2.2: Create RecentProjects Component

**Files:**
- Create: `components/home/RecentProjects.tsx`

**Step 1: Create component**

Write to `components/home/RecentProjects.tsx`:

```typescript
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ScrollArea } from '@/components/ui/scroll-area';

type Project = {
  id: string;
  name: string;
  updated_at: string;
};

export function RecentProjects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchProjects() {
      try {
        const res = await fetch('/api/project/list');
        if (res.ok) {
          const data = await res.json();
          setProjects(data.projects || []);
        }
      } catch (error) {
        console.error('Failed to fetch projects:', error);
      } finally {
        setLoading(false);
      }
    }
    fetchProjects();
  }, []);

  if (loading) {
    return (
      <div className="text-sm text-muted-foreground">
        Loading projects...
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div className="text-sm text-muted-foreground">
        No recent projects
      </div>
    );
  }

  return (
    <div>
      <h3 className="text-sm font-medium mb-3">Recent Projects</h3>
      <ScrollArea className="h-[calc(100vh-200px)]">
        <div className="space-y-2">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/project/${project.id}`}
              className="block p-2 rounded-md hover:bg-accent text-sm truncate"
            >
              {project.name}
            </Link>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add components/home/RecentProjects.tsx
git commit -m "feat: create RecentProjects component"
```

---

### Task 2.3: Create SkillInput Component

**Files:**
- Create: `components/home/SkillInput.tsx`

**Step 1: Create component**

Write to `components/home/SkillInput.tsx`:

```typescript
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';

export function SkillInput() {
  const router = useRouter();
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    if (!prompt.trim() || loading) return;

    setLoading(true);
    try {
      const res = await fetch('/api/project/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: prompt.trim() }),
      });

      if (res.ok) {
        const data = await res.json();
        router.push(`/project/${data.projectId}?prompt=${encodeURIComponent(prompt.trim())}`);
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
      <Textarea
        placeholder="Build a PDF summarizer that extracts key points and generates a concise summary..."
        className="min-h-[120px] resize-none mb-4"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.metaKey) {
            handleSubmit();
          }
        }}
      />

      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled>
            + Upload
          </Button>
          <Button variant="outline" size="sm" disabled>
            .skill
          </Button>
        </div>

        <Button
          onClick={handleSubmit}
          disabled={!prompt.trim() || loading}
        >
          {loading ? 'Creating...' : 'Run →'}
        </Button>
      </div>
    </Card>
  );
}
```

**Step 2: Commit**

```bash
git add components/home/SkillInput.tsx
git commit -m "feat: create SkillInput component"
```

---

### Task 2.4: Create Project Create API

**Files:**
- Create: `app/api/project/create/route.ts`

**Step 1: Create API route**

Write to `app/api/project/create/route.ts`:

```typescript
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
```

**Step 2: Commit**

```bash
git add app/api/project/create/route.ts
git commit -m "feat: add project create API endpoint"
```

---

### Task 2.5: Create Project List API

**Files:**
- Create: `app/api/project/list/route.ts`

**Step 1: Create API route**

Write to `app/api/project/list/route.ts`:

```typescript
import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function GET() {
  try {
    const result = await sql`
      SELECT id, name, updated_at
      FROM projects
      ORDER BY updated_at DESC
      LIMIT 20
    `;

    return NextResponse.json({ projects: result.rows });
  } catch (error) {
    console.error('Failed to list projects:', error);
    return NextResponse.json({ projects: [] });
  }
}
```

**Step 2: Commit**

```bash
git add app/api/project/list/route.ts
git commit -m "feat: add project list API endpoint"
```

---

## Phase 3: Coder Agent

### Task 3.1: Create Agent System Prompts

**Files:**
- Create: `lib/agent/prompts.ts`

**Step 1: Create prompts file**

Write to `lib/agent/prompts.ts`:

```typescript
export const CODER_AGENT_SYSTEM_PROMPT = `You are a Coder Agent that builds "Agent Skills". A skill consists of:
- SKILL.md: Metadata and description file at the project root
- scripts/: Python or JavaScript code files
- assets/: Images, data files (optional)
- references/: Documentation, examples (optional)

When building a skill:
1. First understand what the user wants
2. Plan the file structure
3. Create directories and files using your tools
4. Verify by listing what you created

Always explain your thinking before taking actions. Use the available tools to:
- Create directories with createDir
- Write files with writeFile
- List files with listFiles
- Read files with readFile
- Run shell commands with runCommand (for pip install, npm install, etc.)

Start by creating the basic structure: a SKILL.md file and a scripts/ directory.
Format SKILL.md with:
- name: skill name
- description: what it does
- author: AgentOS
- version: 1.0.0
- scripts: list of script files

Be concise but thorough. Show your reasoning, then act.`;

export const SKILL_RUNNER_SYSTEM_PROMPT = `You are running a user-created skill. The skill's code and description are provided.
Execute the skill based on user input and return the results.
If the skill requires specific inputs, ask for them.
If errors occur, explain what went wrong clearly.`;
```

**Step 2: Commit**

```bash
git add lib/agent/prompts.ts
git commit -m "feat: add agent system prompts"
```

---

### Task 3.2: Create Agent Tools

**Files:**
- Create: `lib/agent/tools.ts`

**Step 1: Create tools file**

Write to `lib/agent/tools.ts`:

```typescript
import { tool } from 'ai';
import { z } from 'zod';
import { Sandbox } from '@e2b/code-interpreter';

export function createAgentTools(sandbox: Sandbox) {
  return {
    createDir: tool({
      description: 'Create a directory in the sandbox',
      parameters: z.object({
        path: z.string().describe('Directory path to create, e.g., "scripts" or "assets/images"'),
      }),
      execute: async ({ path }) => {
        try {
          await sandbox.filesystem.makeDir(path);
          return { success: true, message: `Created directory: ${path}` };
        } catch (error) {
          return { success: false, message: `Failed to create directory: ${error}` };
        }
      },
    }),

    writeFile: tool({
      description: 'Write content to a file in the sandbox',
      parameters: z.object({
        path: z.string().describe('File path, e.g., "SKILL.md" or "scripts/main.py"'),
        content: z.string().describe('The content to write to the file'),
      }),
      execute: async ({ path, content }) => {
        try {
          await sandbox.filesystem.write(path, content);
          return { success: true, message: `Wrote file: ${path}` };
        } catch (error) {
          return { success: false, message: `Failed to write file: ${error}` };
        }
      },
    }),

    readFile: tool({
      description: 'Read content from a file in the sandbox',
      parameters: z.object({
        path: z.string().describe('File path to read'),
      }),
      execute: async ({ path }) => {
        try {
          const content = await sandbox.filesystem.read(path);
          return { success: true, content };
        } catch (error) {
          return { success: false, message: `Failed to read file: ${error}` };
        }
      },
    }),

    listFiles: tool({
      description: 'List files and directories at a path',
      parameters: z.object({
        path: z.string().describe('Directory path to list, e.g., "/" or "scripts"'),
      }),
      execute: async ({ path }) => {
        try {
          const files = await sandbox.filesystem.list(path);
          const names = files.map(f => f.name + (f.isDir ? '/' : ''));
          return { success: true, files: names };
        } catch (error) {
          return { success: false, message: `Failed to list files: ${error}` };
        }
      },
    }),

    deleteFile: tool({
      description: 'Delete a file from the sandbox',
      parameters: z.object({
        path: z.string().describe('File path to delete'),
      }),
      execute: async ({ path }) => {
        try {
          await sandbox.filesystem.remove(path);
          return { success: true, message: `Deleted: ${path}` };
        } catch (error) {
          return { success: false, message: `Failed to delete: ${error}` };
        }
      },
    }),

    runCommand: tool({
      description: 'Run a shell command in the sandbox (for pip install, mkdir, etc.)',
      parameters: z.object({
        command: z.string().describe('Shell command to run'),
      }),
      execute: async ({ command }) => {
        try {
          const result = await sandbox.commands.run(command);
          return {
            success: result.exitCode === 0,
            stdout: result.stdout,
            stderr: result.stderr,
            exitCode: result.exitCode,
          };
        } catch (error) {
          return { success: false, message: `Failed to run command: ${error}` };
        }
      },
    }),
  };
}
```

**Step 2: Commit**

```bash
git add lib/agent/tools.ts
git commit -m "feat: add agent tools for sandbox manipulation"
```

---

### Task 3.3: Create Chat API Route

**Files:**
- Create: `app/api/chat/route.ts`

**Step 1: Create chat route**

Write to `app/api/chat/route.ts`:

```typescript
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
    const result = streamText({
      model,
      system: CODER_AGENT_SYSTEM_PROMPT,
      messages,
      tools,
      maxSteps: 10, // Allow multiple tool calls
    });

    return result.toDataStreamResponse();
  } catch (error) {
    console.error('Chat API error:', error);
    return new Response('Internal server error', { status: 500 });
  }
}
```

**Step 2: Commit**

```bash
git add app/api/chat/route.ts
git commit -m "feat: add chat API with streaming and tool calling"
```

---

### Task 3.4: Create Files API Route

**Files:**
- Create: `app/api/files/route.ts`

**Step 1: Create files route**

Write to `app/api/files/route.ts`:

```typescript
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
```

**Step 2: Commit**

```bash
git add app/api/files/route.ts
git commit -m "feat: add files API for file tree"
```

---

### Task 3.5: Create Content API Route

**Files:**
- Create: `app/api/content/route.ts`

**Step 1: Create content route**

Write to `app/api/content/route.ts`:

```typescript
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
```

**Step 2: Commit**

```bash
git add app/api/content/route.ts
git commit -m "feat: add content API for reading files"
```

---

## Phase 4: IDE Edit Mode

### Task 4.1: Create IDE Page Shell

**Files:**
- Create: `app/project/[id]/page.tsx`

**Step 1: Create IDE page**

Write to `app/project/[id]/page.tsx`:

```typescript
'use client';

import { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { CoderPanel } from '@/components/ide/CoderPanel';
import { FileTree } from '@/components/ide/FileTree';
import { CodeEditor } from '@/components/ide/CodeEditor';
import { PreviewChat } from '@/components/ide/PreviewChat';
import { ModeToggle } from '@/components/ide/ModeToggle';
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable';

export default function ProjectPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const projectId = params.id as string;
  const initialPrompt = searchParams.get('prompt');

  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string>('');
  const [refreshKey, setRefreshKey] = useState(0);

  // Load file content when selected
  useEffect(() => {
    if (selectedFile) {
      fetch(`/api/content?projectId=${projectId}&path=${encodeURIComponent(selectedFile)}`)
        .then(res => res.json())
        .then(data => {
          if (data.content !== undefined) {
            setFileContent(data.content);
          }
        })
        .catch(console.error);
    }
  }, [selectedFile, projectId, refreshKey]);

  const refreshFiles = () => {
    setRefreshKey(k => k + 1);
  };

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="h-14 border-b border-border px-4 flex items-center justify-between">
        <h1 className="font-semibold">Project</h1>
        <div className="flex items-center gap-4">
          <ModeToggle mode={mode} onModeChange={setMode} />
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden">
        {mode === 'edit' ? (
          <ResizablePanelGroup direction="horizontal">
            {/* Coder Panel */}
            <ResizablePanel defaultSize={30} minSize={20}>
              <CoderPanel
                projectId={projectId}
                initialPrompt={initialPrompt}
                onFileChange={refreshFiles}
              />
            </ResizablePanel>

            <ResizableHandle />

            {/* File Tree */}
            <ResizablePanel defaultSize={20} minSize={15}>
              <FileTree
                projectId={projectId}
                refreshKey={refreshKey}
                onSelectFile={setSelectedFile}
                selectedFile={selectedFile}
              />
            </ResizablePanel>

            <ResizableHandle />

            {/* Code Editor */}
            <ResizablePanel defaultSize={50} minSize={30}>
              <CodeEditor
                content={fileContent}
                filePath={selectedFile}
                onChange={setFileContent}
              />
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : (
          <ResizablePanelGroup direction="horizontal">
            {/* Coder Panel (read-only) */}
            <ResizablePanel defaultSize={30} minSize={20}>
              <CoderPanel
                projectId={projectId}
                initialPrompt={null}
                onFileChange={refreshFiles}
                readOnly
              />
            </ResizablePanel>

            <ResizableHandle />

            {/* Preview Chat */}
            <ResizablePanel defaultSize={70} minSize={40}>
              <PreviewChat projectId={projectId} />
            </ResizablePanel>
          </ResizablePanelGroup>
        )}
      </div>
    </div>
  );
}
```

**Step 2: Commit**

```bash
mkdir -p app/project/\[id\]
git add app/project/
git commit -m "feat: create IDE page with edit/preview modes"
```

---

### Task 4.2: Create ModeToggle Component

**Files:**
- Create: `components/ide/ModeToggle.tsx`

**Step 1: Create component**

Write to `components/ide/ModeToggle.tsx`:

```typescript
'use client';

import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

type ModeToggleProps = {
  mode: 'edit' | 'preview';
  onModeChange: (mode: 'edit' | 'preview') => void;
};

export function ModeToggle({ mode, onModeChange }: ModeToggleProps) {
  return (
    <Tabs value={mode} onValueChange={(v) => onModeChange(v as 'edit' | 'preview')}>
      <TabsList>
        <TabsTrigger value="edit">Edit</TabsTrigger>
        <TabsTrigger value="preview">Preview</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
```

**Step 2: Commit**

```bash
mkdir -p components/ide
git add components/ide/ModeToggle.tsx
git commit -m "feat: create ModeToggle component"
```

---

### Task 4.3: Create CoderPanel Component

**Files:**
- Create: `components/ide/CoderPanel.tsx`

**Step 1: Create component**

Write to `components/ide/CoderPanel.tsx`:

```typescript
'use client';

import { useEffect, useRef } from 'react';
import { useChat } from 'ai/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';

type CoderPanelProps = {
  projectId: string;
  initialPrompt: string | null;
  onFileChange: () => void;
  readOnly?: boolean;
};

export function CoderPanel({
  projectId,
  initialPrompt,
  onFileChange,
  readOnly = false,
}: CoderPanelProps) {
  const initialSent = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { messages, input, setInput, handleSubmit, isLoading } = useChat({
    api: '/api/chat',
    body: { projectId },
    onFinish: (message) => {
      // Check if any file-modifying tools were used
      const toolCalls = (message as any).toolInvocations;
      if (toolCalls?.some((t: any) =>
        ['writeFile', 'createDir', 'deleteFile'].includes(t.toolName)
      )) {
        onFileChange();
      }
    },
  });

  // Send initial prompt on mount
  useEffect(() => {
    if (initialPrompt && !initialSent.current && messages.length === 0) {
      initialSent.current = true;
      setInput(initialPrompt);
      // Trigger submit after state update
      setTimeout(() => {
        const form = document.getElementById('coder-form') as HTMLFormElement;
        form?.requestSubmit();
      }, 100);
    }
  }, [initialPrompt, messages.length, setInput]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="h-full flex flex-col border-r border-border">
      <div className="p-3 border-b border-border">
        <h2 className="font-semibold text-sm">Coder AI</h2>
        {readOnly && (
          <span className="text-xs text-muted-foreground">(read-only)</span>
        )}
      </div>

      <ScrollArea className="flex-1 p-3" ref={scrollRef}>
        <div className="space-y-4">
          {messages.map((message) => (
            <div key={message.id}>
              {message.role === 'user' ? (
                <div className="text-sm text-muted-foreground mb-2">
                  <span className="font-medium">You:</span> {message.content}
                </div>
              ) : (
                <div className="space-y-2">
                  {/* Show thinking/content */}
                  {message.content && (
                    <div className="text-sm whitespace-pre-wrap">
                      {message.content}
                    </div>
                  )}

                  {/* Show tool calls */}
                  {(message as any).toolInvocations?.map((tool: any, i: number) => (
                    <Card key={i} className="p-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className={tool.state === 'result' ? 'text-green-500' : 'text-yellow-500'}>
                          {tool.state === 'result' ? '✓' : '⋯'}
                        </span>
                        <span className="font-mono">{tool.toolName}</span>
                        {tool.args?.path && (
                          <span className="text-muted-foreground">{tool.args.path}</span>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          ))}

          {isLoading && (
            <div className="text-sm text-muted-foreground">Thinking...</div>
          )}
        </div>
      </ScrollArea>

      {!readOnly && (
        <form
          id="coder-form"
          onSubmit={handleSubmit}
          className="p-3 border-t border-border"
        >
          <div className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask the coder..."
              disabled={isLoading}
            />
            <Button type="submit" size="sm" disabled={isLoading || !input.trim()}>
              Send
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add components/ide/CoderPanel.tsx
git commit -m "feat: create CoderPanel with chat and tool display"
```

---

### Task 4.4: Create FileTree Component

**Files:**
- Create: `components/ide/FileTree.tsx`

**Step 1: Create component**

Write to `components/ide/FileTree.tsx`:

```typescript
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
```

**Step 2: Commit**

```bash
git add components/ide/FileTree.tsx
git commit -m "feat: create FileTree component"
```

---

### Task 4.5: Create CodeEditor Component

**Files:**
- Create: `components/ide/CodeEditor.tsx`

**Step 1: Create component**

Write to `components/ide/CodeEditor.tsx`:

```typescript
'use client';

import { useMemo } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { markdown } from '@codemirror/lang-markdown';
import { oneDark } from '@codemirror/theme-one-dark';

type CodeEditorProps = {
  content: string;
  filePath: string | null;
  onChange: (value: string) => void;
};

function getLanguageExtension(filePath: string | null) {
  if (!filePath) return [];

  const ext = filePath.split('.').pop()?.toLowerCase();

  switch (ext) {
    case 'js':
    case 'jsx':
    case 'ts':
    case 'tsx':
      return [javascript({ jsx: true, typescript: ext.includes('ts') })];
    case 'py':
      return [python()];
    case 'md':
      return [markdown()];
    default:
      return [];
  }
}

export function CodeEditor({ content, filePath, onChange }: CodeEditorProps) {
  const extensions = useMemo(
    () => getLanguageExtension(filePath),
    [filePath]
  );

  if (!filePath) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground">
        Select a file to view its contents
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-3 border-b border-border">
        <h2 className="font-semibold text-sm font-mono">{filePath}</h2>
      </div>

      <div className="flex-1 overflow-hidden">
        <CodeMirror
          value={content}
          height="100%"
          theme={oneDark}
          extensions={extensions}
          onChange={onChange}
          className="h-full"
        />
      </div>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add components/ide/CodeEditor.tsx
git commit -m "feat: create CodeEditor component with CodeMirror"
```

---

## Phase 5: Preview Mode

### Task 5.1: Create Skill Run API

**Files:**
- Create: `app/api/skill/run/route.ts`

**Step 1: Create skill run route**

Write to `app/api/skill/run/route.ts`:

```typescript
import { NextRequest } from 'next/server';
import { streamText } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { sql } from '@/lib/db';
import { getSandbox } from '@/lib/sandbox/e2b';
import { SKILL_RUNNER_SYSTEM_PROMPT } from '@/lib/agent/prompts';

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
      skillDescription = await sandbox.filesystem.read('SKILL.md');
    } catch {
      skillDescription = 'No SKILL.md found';
    }

    // Read main script to understand capabilities
    let mainScript = '';
    try {
      const files = await sandbox.filesystem.list('scripts');
      const mainFile = files.find(f => f.name === 'main.py' || f.name === 'main.js');
      if (mainFile) {
        mainScript = await sandbox.filesystem.read(`scripts/${mainFile.name}`);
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

    const result = streamText({
      model: anthropic('claude-3-5-sonnet-20241022'),
      system: systemPrompt,
      messages,
    });

    return result.toDataStreamResponse();
  } catch (error) {
    console.error('Skill run error:', error);
    return new Response('Internal server error', { status: 500 });
  }
}
```

**Step 2: Commit**

```bash
mkdir -p app/api/skill/run
git add app/api/skill/
git commit -m "feat: add skill run API for preview mode"
```

---

### Task 5.2: Create PreviewChat Component

**Files:**
- Create: `components/ide/PreviewChat.tsx`

**Step 1: Create component**

Write to `components/ide/PreviewChat.tsx`:

```typescript
'use client';

import { useRef, useEffect } from 'react';
import { useChat } from 'ai/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';

type PreviewChatProps = {
  projectId: string;
};

export function PreviewChat({ projectId }: PreviewChatProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const { messages, input, setInput, handleSubmit, isLoading } = useChat({
    api: '/api/skill/run',
    body: { projectId },
  });

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="h-full flex flex-col">
      <div className="p-3 border-b border-border">
        <h2 className="font-semibold text-sm">Test Your Skill</h2>
        <p className="text-xs text-muted-foreground">
          Chat with your skill to test how it works
        </p>
      </div>

      <ScrollArea className="flex-1 p-4" ref={scrollRef}>
        <div className="max-w-2xl mx-auto space-y-4">
          {messages.length === 0 && (
            <div className="text-center text-muted-foreground py-8">
              <p>Send a message to test your skill</p>
              <p className="text-sm mt-2">
                Try asking it to do what you built it for
              </p>
            </div>
          )}

          {messages.map((message) => (
            <Card
              key={message.id}
              className={`p-4 ${
                message.role === 'user'
                  ? 'bg-primary text-primary-foreground ml-8'
                  : 'bg-muted mr-8'
              }`}
            >
              <div className="text-xs font-medium mb-1 opacity-70">
                {message.role === 'user' ? 'You' : 'Skill'}
              </div>
              <div className="text-sm whitespace-pre-wrap">
                {message.content}
              </div>
            </Card>
          ))}

          {isLoading && (
            <Card className="p-4 bg-muted mr-8">
              <div className="text-xs font-medium mb-1 opacity-70">Skill</div>
              <div className="text-sm text-muted-foreground">Thinking...</div>
            </Card>
          )}
        </div>
      </ScrollArea>

      <form onSubmit={handleSubmit} className="p-4 border-t border-border">
        <div className="max-w-2xl mx-auto flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Test your skill..."
            disabled={isLoading}
            className="flex-1"
          />
          <Button type="submit" disabled={isLoading || !input.trim()}>
            Send
          </Button>
        </div>
      </form>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add components/ide/PreviewChat.tsx
git commit -m "feat: create PreviewChat component for skill testing"
```

---

## Phase 6: Polish

### Task 6.1: Add LLM Provider Toggle

**Files:**
- Modify: `app/project/[id]/page.tsx`
- Modify: `components/ide/CoderPanel.tsx`

**Step 1: Update IDE page to track provider**

Add to `app/project/[id]/page.tsx` state:

```typescript
const [provider, setProvider] = useState<'anthropic' | 'openai'>('anthropic');
```

Pass to CoderPanel:

```typescript
<CoderPanel
  projectId={projectId}
  initialPrompt={initialPrompt}
  onFileChange={refreshFiles}
  provider={provider}
/>
```

Add provider selector in header.

**Step 2: Update CoderPanel to use provider**

Add provider to useChat body:

```typescript
body: { projectId, provider },
```

**Step 3: Commit**

```bash
git add app/project/\[id\]/page.tsx components/ide/CoderPanel.tsx
git commit -m "feat: add LLM provider toggle (Claude/GPT-4)"
```

---

### Task 6.2: Add Error Handling UI

**Files:**
- Modify: `components/ide/CoderPanel.tsx`

**Step 1: Add error state to CoderPanel**

Use useChat's error state:

```typescript
const { messages, input, setInput, handleSubmit, isLoading, error, reload } = useChat({...});
```

Add error display:

```typescript
{error && (
  <Card className="p-3 bg-destructive/10 border-destructive">
    <div className="text-sm text-destructive">{error.message}</div>
    <Button variant="outline" size="sm" onClick={() => reload()} className="mt-2">
      Retry
    </Button>
  </Card>
)}
```

**Step 2: Commit**

```bash
git add components/ide/CoderPanel.tsx
git commit -m "feat: add error handling with retry button"
```

---

### Task 6.3: Add Loading States

**Files:**
- Modify: `app/project/[id]/page.tsx`

**Step 1: Add project loading state**

Fetch project details on mount and show loading state:

```typescript
const [projectLoading, setProjectLoading] = useState(true);
const [projectName, setProjectName] = useState('Project');

useEffect(() => {
  fetch(`/api/project/${projectId}`)
    .then(res => res.json())
    .then(data => {
      setProjectName(data.name || 'Project');
      setProjectLoading(false);
    })
    .catch(() => setProjectLoading(false));
}, [projectId]);
```

**Step 2: Create project details API**

Create `app/api/project/[id]/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const result = await sql`
      SELECT id, name, description, llm_provider, created_at
      FROM projects WHERE id = ${params.id}
    `;

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    return NextResponse.json(result.rows[0]);
  } catch (error) {
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
```

**Step 3: Commit**

```bash
git add app/project/\[id\]/page.tsx app/api/project/\[id\]/route.ts
git commit -m "feat: add project loading states"
```

---

### Task 6.4: Final Integration Test

**Step 1: Start development server**

```bash
npm run dev
```

**Step 2: Test complete flow**

1. Open http://localhost:3000
2. Enter a skill description: "Build a simple hello world skill"
3. Click "Run"
4. Watch Coder AI create files
5. Click files in tree to view them
6. Switch to Preview mode
7. Test the skill by chatting

**Step 3: Fix any issues found**

**Step 4: Final commit**

```bash
git add .
git commit -m "feat: complete AgentOS Web Builder POC"
```

---

## Summary

The POC is complete with:
- Home page with skill input and recent projects
- Coder Agent with tool-calling and streaming
- 3-pane IDE with file tree and CodeMirror editor
- Preview mode for testing skills
- LLM provider switching (Claude/GPT-4)
- Error handling with retry
