"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { createProject, deleteProject } from "@/lib/actions/projects";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, LogOut, Trash2, FolderOpen } from "lucide-react";
import { ProjectView } from "@/components/project-view";
import { ThemeToggle } from "@/components/theme-toggle";

type Project = {
  id: string;
  name: string;
  created_at: string;
};

export function AppShell({ initialProjects }: { initialProjects: Project[] }) {
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    initialProjects[0]?.id || null
  );
  const [newProjectName, setNewProjectName] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const router = useRouter();

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    setCreating(true);
    try {
      const project = await createProject(newProjectName.trim());
      setProjects((prev) => [project, ...prev]);
      setSelectedProjectId(project.id);
      setNewProjectName("");
      setDialogOpen(false);
      toast.success("Project created");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create project");
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteProject(id: string) {
    try {
      await deleteProject(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      if (selectedProjectId === id) {
        setSelectedProjectId(projects.find((p) => p.id !== id)?.id || null);
      }
      toast.success("Project deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete project");
    }
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const selectedProject = projects.find((p) => p.id === selectedProjectId);

  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <div className="flex w-64 flex-col border-r bg-muted/30 motion-safe:animate-slide-in-left">
        <div className="flex items-center justify-between p-4">
          <h1 className="text-lg font-semibold">Transcribe.AI</h1>
          <ThemeToggle />
        </div>
        <Separator />
        <div className="p-2">
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button
                variant="outline"
                className="w-full justify-start gap-2 transition-transform duration-100 active:scale-[0.98]"
                size="sm"
              >
                <Plus className="h-4 w-4" />
                New Project
              </Button>
            </DialogTrigger>
            <DialogContent className="motion-safe:animate-scale-in">
              <DialogHeader>
                <DialogTitle>Create Project</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreateProject} className="space-y-4">
                <Input
                  placeholder="Project name"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  autoFocus
                />
                <Button
                  type="submit"
                  disabled={creating}
                  className="w-full transition-transform duration-100 active:scale-[0.98]"
                >
                  {creating ? "Creating..." : "Create"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        <ScrollArea className="flex-1">
          <div className="space-y-1 p-2">
            {projects.map((project, i) => (
              <div
                key={project.id}
                className={`group flex items-center justify-between rounded-md px-3 py-2 text-sm cursor-pointer transition-all duration-200 motion-safe:animate-fade-in ${
                  selectedProjectId === project.id
                    ? "bg-accent text-accent-foreground shadow-sm"
                    : "hover:bg-accent/50 hover:-translate-y-px hover:shadow-sm"
                }`}
                style={{ animationDelay: `${i * 40}ms` }}
                onClick={() => setSelectedProjectId(project.id)}
              >
                <div className="flex items-center gap-2 truncate">
                  <FolderOpen className="h-4 w-4 shrink-0" />
                  <span className="truncate">{project.name}</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity duration-150"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteProject(project.id);
                  }}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            ))}
            {projects.length === 0 && (
              <p className="px-3 py-8 text-center text-sm text-muted-foreground motion-safe:animate-fade-in">
                No projects yet. Create one to get started.
              </p>
            )}
          </div>
        </ScrollArea>
        <Separator />
        <div className="p-2">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-2 transition-colors duration-150"
            onClick={handleSignOut}
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden">
        {selectedProject ? (
          <div key={selectedProject.id} className="h-full motion-safe:animate-fade-in">
            <ProjectView project={selectedProject} />
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground motion-safe:animate-fade-in">
            Select or create a project to get started.
          </div>
        )}
      </div>
    </div>
  );
}
