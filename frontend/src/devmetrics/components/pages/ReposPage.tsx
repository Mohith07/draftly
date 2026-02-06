import { Card } from "../ui/card";
import { Badge } from "../ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { Input } from "../ui/input";
import { GitBranch, Star, GitFork, Clock, Search } from "lucide-react";
import { useState } from "react";

const repositories = [
  {
    id: 1,
    name: "web-platform",
    description: "Main web application platform",
    language: "TypeScript",
    stars: 245,
    forks: 52,
    openPRs: 8,
    lastUpdate: "2 hours ago",
    status: "active",
    team: "Frontend Team"
  },
  {
    id: 2,
    name: "api-gateway",
    description: "Central API gateway service",
    language: "Go",
    stars: 189,
    forks: 34,
    openPRs: 3,
    lastUpdate: "5 hours ago",
    status: "active",
    team: "Backend Team"
  },
  {
    id: 3,
    name: "mobile-ios",
    description: "iOS mobile application",
    language: "Swift",
    stars: 156,
    forks: 28,
    openPRs: 5,
    lastUpdate: "1 day ago",
    status: "active",
    team: "Mobile Team"
  },
  {
    id: 4,
    name: "mobile-android",
    description: "Android mobile application",
    language: "Kotlin",
    stars: 142,
    forks: 25,
    openPRs: 4,
    lastUpdate: "3 hours ago",
    status: "active",
    team: "Mobile Team"
  },
  {
    id: 5,
    name: "infrastructure",
    description: "Infrastructure as code repository",
    language: "Terraform",
    stars: 98,
    forks: 19,
    openPRs: 2,
    lastUpdate: "1 week ago",
    status: "stable",
    team: "DevOps Team"
  },
  {
    id: 6,
    name: "ml-pipeline",
    description: "Machine learning pipeline",
    language: "Python",
    stars: 203,
    forks: 41,
    openPRs: 6,
    lastUpdate: "4 hours ago",
    status: "active",
    team: "Data Science Team"
  },
  {
    id: 7,
    name: "design-system",
    description: "Component library and design system",
    language: "TypeScript",
    stars: 312,
    forks: 67,
    openPRs: 12,
    lastUpdate: "1 hour ago",
    status: "active",
    team: "Frontend Team"
  },
  {
    id: 8,
    name: "auth-service",
    description: "Authentication and authorization service",
    language: "Node.js",
    stars: 178,
    forks: 31,
    openPRs: 4,
    lastUpdate: "6 hours ago",
    status: "active",
    team: "Backend Team"
  }
];

const languageColors: Record<string, string> = {
  TypeScript: "bg-blue-500",
  Go: "bg-cyan-500",
  Swift: "bg-orange-500",
  Kotlin: "bg-purple-500",
  Terraform: "bg-violet-500",
  Python: "bg-yellow-500",
  "Node.js": "bg-green-500"
};

export function ReposPage() {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredRepos = repositories.filter(repo =>
    repo.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    repo.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="mb-2">Repositories</h1>
        <p className="text-muted-foreground">
          All repositories across teams with activity metrics
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total Repos</p>
              <p className="text-2xl mt-1">{repositories.length}</p>
            </div>
            <GitBranch className="w-8 h-8 text-muted-foreground" />
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total Stars</p>
              <p className="text-2xl mt-1">{repositories.reduce((sum, r) => sum + r.stars, 0)}</p>
            </div>
            <Star className="w-8 h-8 text-muted-foreground" />
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total Forks</p>
              <p className="text-2xl mt-1">{repositories.reduce((sum, r) => sum + r.forks, 0)}</p>
            </div>
            <GitFork className="w-8 h-8 text-muted-foreground" />
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Open PRs</p>
              <p className="text-2xl mt-1">{repositories.reduce((sum, r) => sum + r.openPRs, 0)}</p>
            </div>
            <GitBranch className="w-8 h-8 text-muted-foreground" />
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <div className="mb-4 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search repositories..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Repository</TableHead>
              <TableHead>Language</TableHead>
              <TableHead>Team</TableHead>
              <TableHead className="text-center">Stars</TableHead>
              <TableHead className="text-center">Forks</TableHead>
              <TableHead className="text-center">Open PRs</TableHead>
              <TableHead>Last Update</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRepos.map((repo) => (
              <TableRow key={repo.id}>
                <TableCell>
                  <div>
                    <div className="flex items-center gap-2">
                      <GitBranch className="w-4 h-4" />
                      <span>{repo.name}</span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">{repo.description}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <div className={`w-3 h-3 rounded-full ${languageColors[repo.language]}`} />
                    {repo.language}
                  </div>
                </TableCell>
                <TableCell>{repo.team}</TableCell>
                <TableCell className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <Star className="w-4 h-4" />
                    {repo.stars}
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <GitFork className="w-4 h-4" />
                    {repo.forks}
                  </div>
                </TableCell>
                <TableCell className="text-center">{repo.openPRs}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {repo.lastUpdate}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={repo.status === "active" ? "default" : "secondary"}>
                    {repo.status}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
