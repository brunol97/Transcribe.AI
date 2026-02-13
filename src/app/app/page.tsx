import { getProjects } from "@/lib/actions/projects";
import { AppShell } from "@/components/app-shell";

export default async function AppPage() {
  const projects = await getProjects();
  return <AppShell initialProjects={projects} />;
}
