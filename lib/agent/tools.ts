import { tool } from 'ai';
import { z } from 'zod';
import type { Sandbox } from '@/lib/sandbox/e2b';

export function createAgentTools(sandbox: Sandbox) {
  return {
    createDir: tool({
      description: 'Create a directory in the sandbox',
      parameters: z.object({
        path: z.string().describe('Directory path to create, e.g., "scripts" or "assets/images"'),
      }),
      execute: async ({ path }: { path: string }) => {
        try {
          await sandbox.files.makeDir(path);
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
      execute: async ({ path, content }: { path: string; content: string }) => {
        try {
          await sandbox.files.write(path, content);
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
      execute: async ({ path }: { path: string }) => {
        try {
          const content = await sandbox.files.read(path);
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
      execute: async ({ path }: { path: string }) => {
        try {
          const files = await sandbox.files.list(path);
          const names = files.map((f: { name: string; isDir?: boolean }) => f.name + (f.isDir ? '/' : ''));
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
      execute: async ({ path }: { path: string }) => {
        try {
          await sandbox.files.remove(path);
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
      execute: async ({ command }: { command: string }) => {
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
