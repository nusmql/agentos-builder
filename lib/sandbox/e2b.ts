// Mock E2B Sandbox for development/POC
// Note: In production with Node.js 20+, replace with actual E2B SDK

type FileMock = {
  name: string;
  path: string;
  content: string;
  isDir: boolean;
};

type MockSandbox = {
  sandboxId: string;
  files: {
    list: (path: string) => Promise<{ name: string; isDir: boolean }[]>;
    read: (path: string) => Promise<string>;
    write: (path: string, content: string) => Promise<void>;
    makeDir: (path: string) => Promise<void>;
    remove: (path: string) => Promise<void>;
  };
  commands: {
    run: (command: string) => Promise<{ exitCode: number; stdout: string; stderr: string }>;
  };
  kill: () => Promise<void>;
};

// In-memory file system per sandbox
const sandboxFileSystems: Map<string, FileMock[]> = new Map();

function getFs(sandboxId: string): FileMock[] {
  if (!sandboxFileSystems.has(sandboxId)) {
    // Initialize with default structure
    sandboxFileSystems.set(sandboxId, [
      { name: 'SKILL.md', path: 'SKILL.md', content: '# Skill\n\nDescribe your skill here.', isDir: false },
      { name: 'scripts', path: 'scripts', content: '', isDir: true },
      { name: 'assets', path: 'assets', content: '', isDir: true },
    ]);
  }
  return sandboxFileSystems.get(sandboxId)!;
}

function createMockSandbox(sandboxId: string): MockSandbox {
  return {
    sandboxId,
    files: {
      list: async (path: string) => {
        const fs = getFs(sandboxId);
        const normalizedPath = path === '/' || path === '' ? '' : path.replace(/^\//, '').replace(/\/$/, '');

        return fs
          .filter(f => {
            if (normalizedPath === '') {
              // Root level: show items without path separators
              return !f.path.includes('/');
            }
            // Show items directly inside this directory
            const parentPath = f.path.substring(0, f.path.lastIndexOf('/'));
            return parentPath === normalizedPath;
          })
          .map(f => ({ name: f.name, isDir: f.isDir }));
      },
      read: async (path: string) => {
        const fs = getFs(sandboxId);
        const normalizedPath = path.replace(/^\//, '');
        const file = fs.find(f => f.path === normalizedPath && !f.isDir);
        if (!file) throw new Error(`File not found: ${path}`);
        return file.content;
      },
      write: async (path: string, content: string) => {
        const fs = getFs(sandboxId);
        const normalizedPath = path.replace(/^\//, '');
        const existingIndex = fs.findIndex(f => f.path === normalizedPath);
        const name = normalizedPath.split('/').pop() || normalizedPath;

        if (existingIndex >= 0) {
          fs[existingIndex].content = content;
        } else {
          fs.push({ name, path: normalizedPath, content, isDir: false });
        }
      },
      makeDir: async (path: string) => {
        const fs = getFs(sandboxId);
        const normalizedPath = path.replace(/^\//, '').replace(/\/$/, '');
        const name = normalizedPath.split('/').pop() || normalizedPath;

        if (!fs.find(f => f.path === normalizedPath)) {
          fs.push({ name, path: normalizedPath, content: '', isDir: true });
        }
      },
      remove: async (path: string) => {
        const fs = getFs(sandboxId);
        const normalizedPath = path.replace(/^\//, '');
        const index = fs.findIndex(f => f.path === normalizedPath);
        if (index >= 0) fs.splice(index, 1);
      },
    },
    commands: {
      run: async (command: string) => {
        // Mock command execution
        console.log(`[Mock] Running command: ${command}`);
        return { exitCode: 0, stdout: `[Mock] Command executed: ${command}`, stderr: '' };
      },
    },
    kill: async () => {
      sandboxFileSystems.delete(sandboxId);
    },
  };
}

const sandboxCache: Map<string, MockSandbox> = new Map();

export async function createSandbox(): Promise<MockSandbox> {
  const sandboxId = `sandbox-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const sandbox = createMockSandbox(sandboxId);
  sandboxCache.set(sandboxId, sandbox);
  return sandbox;
}

export async function getSandbox(sandboxId: string): Promise<MockSandbox | null> {
  if (sandboxCache.has(sandboxId)) {
    return sandboxCache.get(sandboxId)!;
  }

  // Create a new sandbox with this ID (simulates reconnection)
  const sandbox = createMockSandbox(sandboxId);
  sandboxCache.set(sandboxId, sandbox);
  return sandbox;
}

export async function listFiles(sandbox: MockSandbox, path: string = '/'): Promise<string[]> {
  try {
    const files = await sandbox.files.list(path);
    return files.map(f => f.name);
  } catch (error) {
    console.error('Failed to list files:', error);
    return [];
  }
}

export async function readFile(sandbox: MockSandbox, path: string): Promise<string> {
  try {
    const content = await sandbox.files.read(path);
    return content;
  } catch (error) {
    console.error('Failed to read file:', error);
    return '';
  }
}

export async function writeFile(sandbox: MockSandbox, path: string, content: string): Promise<boolean> {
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

// Type for external use
export type Sandbox = MockSandbox;
