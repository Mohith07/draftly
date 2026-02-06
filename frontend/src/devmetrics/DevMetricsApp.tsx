import { useState } from "react";
import { useLocation, useNavigate, Outlet } from "react-router-dom";
import {
  Users,
  GitBranch,
  BarChart3,
  Network,
  Award,
  Menu,
  Sparkles,
} from "lucide-react";
import { Button } from "./components/ui/button";
import { ThemeToggle } from "../components/ThemeToggle";
type Page = "teams" | "repos" | "features" | "code-metrics" | "dependency-metrics" | "engineers-scoring";

const navigationItems: Array<{
  id: Page;
  label: string;
  icon: typeof Users;
  path: string;
}> = [
  { id: "teams", label: "Teams", icon: Users, path: "/teams" },
  { id: "repos", label: "Repos", icon: GitBranch, path: "/repos" },
  { id: "features", label: "Features", icon: Sparkles, path: "/features" },
  { id: "code-metrics", label: "Code Metrics", icon: BarChart3, path: "/code-metrics" },
  { id: "dependency-metrics", label: "Dependency Metrics", icon: Network, path: "/dependency-metrics" },
  { id: "engineers-scoring", label: "Engineers Scoring", icon: Award, path: "/engineers-scoring" },
];

const isPathActive = (targetPath: string, currentPath: string) => {
  return currentPath === targetPath || currentPath.startsWith(`${targetPath}/`);
};

export default function DevMetricsApp() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();
  const activeItem = navigationItems.find((item) => isPathActive(item.path, location.pathname));

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? "w-64" : "w-0"
        } transition-all duration-300 border-r bg-card overflow-hidden`}
      >
        <div className="p-6 border-b">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h2>DevMetrics</h2>
              <p className="text-xs text-muted-foreground">Engineering Analytics</p>
            </div>
          </div>
        </div>

        <nav className="p-4">
          <div className="space-y-1">
            {navigationItems.map((item) => {
              const Icon = item.icon;
              const isActive = isPathActive(item.path, location.pathname);
              return (
                <Button
                  key={item.id}
                  variant={isActive ? "default" : "ghost"}
                  className="w-full justify-start"
                  onClick={() => navigate(item.path)}
                >
                  <Icon className="w-4 h-4 mr-3" />
                  {item.label}
                </Button>
              );
            })}
          </div>
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-2 border-t bg-card">
          <div className="flex items-center gap-3 p-1.5">
            <div className="w-8 h-8 bg-gradient-to-br from-[var(--gradient-accent-from)] to-[var(--gradient-accent-to)] rounded-full flex items-center justify-center text-white text-xs">
              JD
            </div>
            <div className="flex-1">
              <p className="text-sm">John Doe</p>
              <p className="text-xs text-muted-foreground">Admin</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="border-b bg-card p-4 flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            <Menu className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-xl">
              {activeItem?.label ?? "DevMetrics"}
            </h1>
          </div>
          <ThemeToggle />
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
