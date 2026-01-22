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
