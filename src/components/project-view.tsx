"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CaptureTab } from "@/components/capture-tab";
import { SchemaBuilderTab } from "@/components/schema-builder-tab";
import { ResultsTab } from "@/components/results-tab";
import { SettingsTab } from "@/components/settings-tab";

type Project = {
  id: string;
  name: string;
  created_at: string;
};

export function ProjectView({ project }: { project: Project }) {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-6 py-4 motion-safe:animate-fade-in">
        <h2 className="text-xl font-semibold">{project.name}</h2>
      </div>
      <Tabs defaultValue="capture" className="flex flex-1 flex-col overflow-hidden">
        <div className="border-b px-6">
          <TabsList className="h-10">
            <TabsTrigger value="capture" className="transition-colors duration-150">Capture</TabsTrigger>
            <TabsTrigger value="schema" className="transition-colors duration-150">Schema Builder</TabsTrigger>
            <TabsTrigger value="results" className="transition-colors duration-150">Results</TabsTrigger>
            <TabsTrigger value="settings" className="transition-colors duration-150">Settings</TabsTrigger>
          </TabsList>
        </div>
        <div className="flex-1 overflow-auto">
          <TabsContent value="capture" className="mt-0 h-full motion-safe:animate-fade-in">
            <CaptureTab projectId={project.id} />
          </TabsContent>
          <TabsContent value="schema" className="mt-0 h-full motion-safe:animate-fade-in">
            <SchemaBuilderTab projectId={project.id} />
          </TabsContent>
          <TabsContent value="results" className="mt-0 h-full motion-safe:animate-fade-in">
            <ResultsTab projectId={project.id} />
          </TabsContent>
          <TabsContent value="settings" className="mt-0 h-full motion-safe:animate-fade-in">
            <SettingsTab projectId={project.id} />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
