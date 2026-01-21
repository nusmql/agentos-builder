This is a comprehensive documentation package for your POC. It includes the **PRD (User Stories)** and the **Backend Technical Specification** specifically tailored for the **UI-7 "Generative IDE"** architecture.

---

# Part 1: Product Requirements Document (POC Scope)

**Product Name:** AgentOS Web Builder (POC)
**Scope:** UI-1 (Home) through UI-7 (Skill IDE).
**Goal:** Enable a user to describe a skill in natural language, have an AI generate the code structure in a sandbox, and verify the files in a browser-based IDE.

### **1. Core User Stories**

#### **Phase 1: Project Initialization (UI-1)**

* **US-1.1:** As a user, I want to click "New Skill Project" on the home dashboard so that I can start building a new capability.
* **US-1.2:** As a user, I want to see a list of my recent projects on the sidebar so I can quickly resume work.

#### **Phase 2: Generative Construction (UI-4, UI-5, UI-6)**

* **US-2.1:** As a user, I want to chat with a "Coder Agent" to describe my requirements (e.g., "Build a PDF summarizer").
* **US-2.2:** As a user, I want to upload reference files (images, docs) to the chat so the Agent understands the context.
* **US-2.3:** As a user, I want to see "Thinking Logs" or "Status Steps" (e.g., *✓ Created scripts folder*) so I know the Agent is working (UI-6).
* **US-2.4:** As a user, I want the Agent to **automatically generate** the `SKILL.md` and initial Python scripts inside a secure sandbox without me writing code.

#### **Phase 3: Verification & Editing (UI-7)**

* **US-3.1:** As a user, I want to see a **3-pane layout** (Chat | Files | Editor) to review what the Agent built.
* **US-3.2:** As a user, I want to click a file in the "File Tree" to open its contents in the Code Editor.
* **US-3.3:** As a user, I want the Code Editor to support syntax highlighting for Python and Markdown.
* **US-3.4:** As a user, if I ask the Agent to "Fix the bug," I want the File Tree and Code Editor to **auto-refresh** to show the changes made by the Agent.

---

# Part 2: Backend Specification (UI-7 Focus)

**Architecture Pattern:** **"Backend-for-Frontend" (BFF)** with State Synchronization.
**Core Tech Stack:** Next.js (Server Actions) + Vercel AI SDK + E2B (Sandbox).

### **1. The Sandbox "Manager" (Orchestration)**

Since E2B sandboxes are ephemeral cloud VMs, you need a way to link a User's Browser Session to a specific Sandbox ID.

* **Database Schema (Postgres/Redis):**
```sql
Table: ProjectSessions
- project_id (UUID)
- user_id (UUID)
- sandbox_id (String)  // The E2B Instance ID
- last_active (Timestamp)

```



### **2. The API Endpoints**

You need three primary communication channels.

#### **A. Agent Chat Endpoint (The "Brain")**

* **Route:** `POST /api/chat`
* **Input:** `{ messages: [], projectId: "..." }`
* **Logic (Vercel AI SDK):**
1. Retrieve `sandbox_id` for this project.
2. Initialize the LLM (Claude 3.5 Sonnet recommended for coding).
3. **Define Tools:** Give the LLM tools to control the E2B sandbox.
* `write_file(path, content)`
* `read_file(path)`
* `run_shell(command)`
* `list_files(path)`


4. **Execute:** The LLM receives the user prompt ("Make a script")  Calls `write_file` tool  Backend executes this on E2B  Returns result to LLM  LLM replies to user.


* **Output:** Streaming text response (Natural language explanation).

#### **B. File System Sync (The "Middle Pane")**

* **Route:** `GET /api/project/files?path=/`
* **Logic:**
1. Connect to the running E2B sandbox.
2. Run `ls -R` or use the E2B Filesystem API.
3. Return a JSON tree structure.


* **Trigger:** The Frontend calls this **automatically** whenever the Agent finishes a `write_file` tool call (using `onToolCall` callbacks).

#### **C. File Content (The "Right Pane")**

* **Route:** `GET /api/project/content?path=scripts/main.py`
* **Logic:** Reads the raw string content from the E2B sandbox.

---

# Part 3: POC Implementation Strategy

Here is the concrete "How-To" guide to building the **UI-7 Sandbox Environment** for the POC.

### **The "Secret Sauce": The Coder Agent Logic**

You don't need a complex custom agent framework. Use the **Vercel AI SDK (`streamText`)** with **Tools**.

#### **1. Setup the Agent (Server-Side)**

```typescript
// app/api/chat/route.ts
import { streamText, tool } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { Sandbox } from 'e2b';
import { z } from 'zod';

export async function POST(req: Request) {
  const { messages, sandboxID } = await req.json();

  // 1. Reconnect to the existing Sandbox
  const sandbox = await Sandbox.connect(sandboxID);

  // 2. Stream the response with "Tools" enabled
  const result = await streamText({
    model: anthropic('claude-3-5-sonnet-20240620'),
    messages,
    system: `You are a Coder Agent. You build "Agent Skills" which consist of a 'SKILL.md' file and a 'scripts/' folder.
             Always check if the 'scripts' folder exists before writing code. Use the provided tools to manipulate the file system.`,
    tools: {
      // Tool: Create or Update File
      writeFile: tool({
        description: 'Write content to a file in the sandbox',
        parameters: z.object({
          path: z.string().describe('File path, e.g., scripts/main.py'),
          content: z.string().describe('The code or text content'),
        }),
        execute: async ({ path, content }) => {
          await sandbox.filesystem.write(path, content);
          return `Successfully wrote to ${path}`;
        },
      }),

      // Tool: List Files (for the Agent to see what it built)
      listFiles: tool({
        description: 'List files in a directory',
        parameters: z.object({ path: z.string() }),
        execute: async ({ path }) => {
          return await sandbox.filesystem.list(path);
        },
      }),
      
      // Tool: Run Command (for initializing project)
      runCommand: tool({
        description: 'Run a shell command (mkdir, pip install, etc.)',
        parameters: z.object({ cmd: z.string() }),
        execute: async ({ cmd }) => {
          const proc = await sandbox.process.start({ cmd });
          await proc.wait();
          return `Command executed: ${cmd}`;
        },
      }),
    },
  });

  return result.toDataStreamResponse();
}

```

#### **2. The Frontend State Management (Client-Side)**

To make UI-7 feel "Live," you need to refresh the File Tree whenever the Agent touches a file.

```javascript
// A simplified React hook structure
import { useChat } from 'ai/react';

export default function SkillIDE() {
  const { messages, input, handleSubmit } = useChat({
    // Magic Trick: Listen for Tool Invocations
    onFinish: (message) => {
        // If the agent used "writeFile", refresh the file tree
        const usedTools = message.toolInvocations;
        if (usedTools?.some(t => t.toolName === 'writeFile')) {
           refreshFileTree(); 
        }
    }
  });

  return (
    <div className="three-pane-layout">
       <AgentSidebar messages={messages} />
       <FileTree onSelect={openFile} />
       <MonacoEditor code={activeFileContent} />
    </div>
  )
}

```

### **Summary of POC Workflow**

1. **User Enters UI-4:** Frontend calls API to create a `new Sandbox()`. ID is stored in URL or Context.
2. **User Chats:** "Create a scraping skill."
3. **Backend Agent:**
* Calls `runCommand("mkdir scripts")`.
* Calls `writeFile("SKILL.md", "...")`.
* Calls `writeFile("scripts/scrape.py", "...")`.


4. **Frontend (UI-7):**
* Detects `writeFile` tool usage.
* Triggers `GET /api/files` to fetch the new tree.
* Updates the middle pane instantly.


5. **User Clicks File:** Frontend calls `GET /api/content` and displays it in Monaco.

This approach gives you the **"Coder Agent + Editor + File Manager"** functionality with minimal boilerplate code, perfect for a POC.