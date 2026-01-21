# AgentOS Web Builder - POC Design

**Date:** 2026-01-22
**Status:** Draft
**Scope:** UI-1 (Home) through UI-7 (Skill IDE)

## Overview

AgentOS Web Builder is a browser-based IDE where users describe AI skills in natural language, a Coder Agent builds them in a cloud sandbox, and users can test them in Preview mode.

### Core Flow

```
Home: Describe skill → [Run] → IDE opens → Coder builds → User reviews → [Preview] → Test skill
```

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 14 (App Router) |
| Styling | Tailwind CSS + shadcn/ui |
| Code Editor | CodeMirror 6 (Python, JS, Markdown) |
| AI SDK | Vercel AI SDK |
| LLM Providers | Anthropic Claude + OpenAI GPT-4 (switchable) |
| Sandbox | E2B (multi-language: Python + Node.js) |
| Database | Vercel Postgres |
| Deployment | Vercel |
| Auth | None for POC |
| i18n | English only for POC |

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (Next.js)                       │
├─────────────────────────────────────────────────────────────────┤
│  Home (Input)         │           IDE (Edit/Preview)            │
└────────┬──────────────┴──────────────────┬──────────────────────┘
         │                                 │
         ▼                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                     API LAYER (Next.js Routes)                  │
├──────────────┬──────────────┬─────────────┬────────────────────┤
│ POST /api/   │ GET /api/    │ GET /api/   │ POST /api/         │
│ chat         │ files        │ content     │ skill/run          │
│ (Coder AI)   │ (File tree)  │ (File read) │ (Preview mode)     │
└──────┬───────┴──────┬───────┴──────┬──────┴─────────┬──────────┘
       │              │              │                │
       ▼              ▼              ▼                ▼
┌─────────────────────────────────────────────────────────────────┐
│                      E2B SANDBOX (Cloud VM)                     │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │ Python 3.x  │  │ Node.js 18+ │  │ Filesystem (SKILL.md,   │  │
│  │ + pip       │  │ + npm       │  │ scripts/, assets/, etc) │  │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────────────────┐
│                    VERCEL POSTGRES                              │
│  projects, chat_messages, uploads                               │
└─────────────────────────────────────────────────────────────────┘
```

## Database Schema

```sql
-- Projects table: stores project metadata and state
CREATE TABLE projects (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(255) NOT NULL,
    description     TEXT,
    sandbox_id      VARCHAR(255),
    sandbox_status  VARCHAR(50) DEFAULT 'inactive',
    files_snapshot  JSONB,
    llm_provider    VARCHAR(50) DEFAULT 'anthropic',
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

-- Chat history: stores conversation with Coder AI
CREATE TABLE chat_messages (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id      UUID REFERENCES projects(id) ON DELETE CASCADE,
    role            VARCHAR(20) NOT NULL,
    content         TEXT NOT NULL,
    tool_calls      JSONB,
    mode            VARCHAR(20) DEFAULT 'edit',
    created_at      TIMESTAMP DEFAULT NOW()
);

-- Uploaded files: reference files user uploads for context
CREATE TABLE uploads (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id      UUID REFERENCES projects(id) ON DELETE CASCADE,
    filename        VARCHAR(255) NOT NULL,
    file_type       VARCHAR(50),
    storage_url     VARCHAR(500),
    created_at      TIMESTAMP DEFAULT NOW()
);
```

## API Endpoints

| Endpoint | Purpose | Used In |
|----------|---------|---------|
| `POST /api/chat` | Coder AI conversation + tool execution | Edit mode |
| `POST /api/skill/run` | Execute skill and chat with it | Preview mode |
| `GET /api/files?path=/` | List files in sandbox | File tree |
| `GET /api/content?path=x` | Read file content | Editor |
| `POST /api/project/create` | Create new project + sandbox | Home |
| `POST /api/project/save` | Snapshot files to database | Auto-save |

## Coder Agent Design

### System Prompt

```
You are a Coder Agent that builds "Agent Skills". A skill consists of:
- SKILL.md: Metadata and description
- scripts/: Python or JavaScript code files
- assets/: Images, data files
- references/: Documentation, examples

When building a skill:
1. First understand what the user wants
2. Plan the file structure
3. Create directories and files using your tools
4. Verify by listing what you created

Always explain your thinking before taking actions.
```

### Agent Tools

| Tool | Description | Parameters |
|------|-------------|------------|
| `writeFile` | Create or update a file | `path`, `content` |
| `readFile` | Read file contents | `path` |
| `listFiles` | List directory contents | `path` |
| `runCommand` | Execute shell command | `cmd` |
| `deleteFile` | Remove a file | `path` |
| `createDir` | Create directory | `path` |

### Streaming Response Structure

```typescript
{
  type: 'thinking',     // Agent's reasoning
  content: '...'
}
{
  type: 'tool_call',    // Action being taken
  tool: 'createDir',
  args: { path: 'scripts' },
  status: 'running'
}
{
  type: 'tool_result',  // Action completed
  tool: 'createDir',
  result: 'Created scripts/',
  status: 'complete'
}
{
  type: 'message',      // Final response
  content: '...'
}
```

### Error Handling

Tool fails → Agent auto-retries once → Still fails → Show error to user → User decides

## UI Screens

### Home Page (UI-1/2/3 Combined)

```
┌─────────────────────────────────────────────────────────────────┐
│  Logo                                                           │
├──────────────┬──────────────────────────────────────────────────┤
│              │                                                  │
│  Recent      │      "Describe the skill you want to build"     │
│  Projects    │                                                  │
│  (sidebar)   │   ┌───────────────────────────────────────────┐  │
│              │   │ "Build a PDF summarizer that extracts     │  │
│  • Project 1 │   │  key points and generates a summary..."   │  │
│  • Project 2 │   └───────────────────────────────────────────┘  │
│              │                                                  │
│              │   [+ Upload] [Link] [.skill]          [Run →]   │
│              │                                                  │
└──────────────┴──────────────────────────────────────────────────┘
```

### IDE - Edit Mode (UI-7)

```
┌─────────────────────────────────────────────────────────────────┐
│  Project Name              [Edit | Preview]           [Deploy]  │
├─────────────────┬─────────────────┬─────────────────────────────┤
│   CODER AI      │    FILES        │         EDITOR              │
│                 │                 │                             │
│  Thinking...    │  ▼ project/     │  # SKILL.md                 │
│  Planning the   │    ▼ scripts/   │                             │
│  file structure │      main.py    │  name: pdf-summarizer       │
│                 │    ▼ assets/    │  description: ...           │
│  ✓ Created dir  │    SKILL.md     │                             │
│  ✓ Wrote file   │                 │                             │
│                 │                 │                             │
│  ┌───────────┐  │                 │                             │
│  │ Ask coder │  │                 │                             │
│  └───────────┘  │                 │                             │
└─────────────────┴─────────────────┴─────────────────────────────┘
```

### IDE - Preview Mode (UI-7)

```
┌─────────────────────────────────────────────────────────────────┐
│  Project Name              [Edit | Preview]           [Deploy]  │
├─────────────────┬───────────────────────────────────────────────┤
│   CODER AI      │              SKILL CHAT                       │
│   (read-only)   │                                               │
│                 │    User: Summarize this PDF                   │
│  ✓ Created dir  │                                               │
│  ✓ Wrote file   │    Skill: Here's the summary...              │
│  ✓ Built skill  │                                               │
│                 │    ┌─────────────────────────────────────┐    │
│                 │    │ Test your skill...          [Send]  │    │
│                 │    └─────────────────────────────────────┘    │
└─────────────────┴───────────────────────────────────────────────┘
```

## File Uploads

Supported types:
- Images: PNG, JPG (visual context)
- Audio: MP3, WAV (voice-based skill references)
- Text/Code: MD, JS, PY, TS
- Packages: .skill files, .zip bundles

## Project File Structure

```
agentos-builder/
├── app/
│   ├── page.tsx                    # Home (input + recent projects)
│   ├── project/
│   │   └── [id]/
│   │       └── page.tsx            # UI-7 IDE (Edit/Preview modes)
│   ├── api/
│   │   ├── chat/
│   │   │   └── route.ts            # Coder Agent endpoint
│   │   ├── skill/
│   │   │   └── run/
│   │   │       └── route.ts        # Preview mode skill execution
│   │   ├── files/
│   │   │   └── route.ts            # List files in sandbox
│   │   ├── content/
│   │   │   └── route.ts            # Read file content
│   │   └── project/
│   │       ├── create/
│   │       │   └── route.ts        # Create project + sandbox
│   │       └── save/
│   │           └── route.ts        # Snapshot files to DB
│   └── layout.tsx
├── components/
│   ├── home/
│   │   ├── SkillInput.tsx          # Main input with upload buttons
│   │   └── RecentProjects.tsx      # Sidebar list
│   ├── ide/
│   │   ├── CoderPanel.tsx          # Left panel (thinking + actions)
│   │   ├── FileTree.tsx            # Middle panel
│   │   ├── CodeEditor.tsx          # Right panel (CodeMirror)
│   │   ├── PreviewChat.tsx         # Preview mode chat
│   │   └── ModeToggle.tsx          # Edit/Preview switch
│   └── ui/                         # shadcn components
├── lib/
│   ├── agent/
│   │   ├── tools.ts                # Agent tool definitions
│   │   └── prompts.ts              # System prompts
│   ├── sandbox/
│   │   └── e2b.ts                  # E2B sandbox helpers
│   ├── db/
│   │   └── queries.ts              # Database queries
│   └── utils.ts
├── .env.local                      # API keys
└── package.json
```

## Implementation Phases

| Phase | Scope | Deliverable |
|-------|-------|-------------|
| **Phase 1** | Foundation | Next.js setup, DB schema, E2B connection, basic UI shell |
| **Phase 2** | Home Page | Input component, file upload, project creation flow |
| **Phase 3** | Coder Agent | Chat API, tool definitions, streaming responses |
| **Phase 4** | IDE Edit Mode | 3-pane layout, file tree, CodeMirror editor, real-time sync |
| **Phase 5** | Preview Mode | Mode toggle, skill execution, test chat interface |
| **Phase 6** | Polish | Error handling, auto-save, hibernate/restore, LLM switching |

## Environment Variables

```env
# LLM Providers
ANTHROPIC_API_KEY=
OPENAI_API_KEY=

# E2B Sandbox
E2B_API_KEY=

# Database
POSTGRES_URL=

# File Storage (for uploads)
BLOB_READ_WRITE_TOKEN=
```

## Out of Scope (POC)

- User authentication
- Team collaboration
- Billing/usage limits
- Mobile responsive design
- Deployment flow (UI-8)
