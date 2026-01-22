import { Sandbox } from '@e2b/code-interpreter';

const sandboxCache: Map<string, Sandbox> = new Map();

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
    const files = await sandbox.files.list(path);
    return files.map((f: { name: string }) => f.name);
  } catch (error) {
    console.error('Failed to list files:', error);
    return [];
  }
}

export async function readFile(sandbox: Sandbox, path: string): Promise<string> {
  try {
    const content = await sandbox.files.read(path);
    return content;
  } catch (error) {
    console.error('Failed to read file:', error);
    return '';
  }
}

export async function writeFile(sandbox: Sandbox, path: string, content: string): Promise<boolean> {
  try {
    await sandbox.files.write(path, content);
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

export type { Sandbox };
