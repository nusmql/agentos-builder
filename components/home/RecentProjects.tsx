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
