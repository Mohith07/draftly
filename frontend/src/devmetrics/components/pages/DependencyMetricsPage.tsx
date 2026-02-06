import { Card } from "../ui/card";
import { Badge } from "../ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { Avatar } from "../ui/avatar";
import { AlertTriangle, CheckCircle2, Users, XCircle, User, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "../ui/button";

const teamsData = [
  {
    id: 1,
    name: "Frontend Team",
    members: 8,
    repositories: [
      {
        id: 1,
        name: "web-platform",
        status: "healthy",
        dependentEngineers: [],
        riskLevel: "low"
      },
      {
        id: 2,
        name: "design-system",
        status: "at-risk",
        dependentEngineers: ["Frank Miller"],
        riskLevel: "medium",
        detail: "Frank Miller owns 78% of the codebase"
      },
      {
        id: 3,
        name: "admin-dashboard",
        status: "healthy",
        dependentEngineers: [],
        riskLevel: "low"
      },
      {
        id: 4,
        name: "customer-portal",
        status: "critical",
        dependentEngineers: ["Jack Anderson"],
        riskLevel: "high",
        detail: "Jack Anderson is the only contributor (100%)"
      }
    ]
  },
  {
    id: 2,
    name: "Backend Team",
    members: 10,
    repositories: [
      {
        id: 5,
        name: "api-gateway",
        status: "healthy",
        dependentEngineers: [],
        riskLevel: "low"
      },
      {
        id: 6,
        name: "auth-service",
        status: "at-risk",
        dependentEngineers: ["Emma Davis"],
        riskLevel: "medium",
        detail: "Emma Davis owns 82% of the codebase"
      },
      {
        id: 7,
        name: "payment-service",
        status: "critical",
        dependentEngineers: ["Henry Wilson"],
        riskLevel: "high",
        detail: "Henry Wilson is the only active contributor"
      },
      {
        id: 8,
        name: "notification-service",
        status: "healthy",
        dependentEngineers: [],
        riskLevel: "low"
      },
      {
        id: 9,
        name: "user-service",
        status: "healthy",
        dependentEngineers: [],
        riskLevel: "low"
      }
    ]
  },
  {
    id: 3,
    name: "Mobile Team",
    members: 6,
    repositories: [
      {
        id: 10,
        name: "mobile-ios",
        status: "critical",
        dependentEngineers: ["Ivy Martinez"],
        riskLevel: "high",
        detail: "Ivy Martinez owns 91% of the codebase"
      },
      {
        id: 11,
        name: "mobile-android",
        status: "at-risk",
        dependentEngineers: ["Liam Taylor"],
        riskLevel: "medium",
        detail: "Liam Taylor owns 73% of the codebase"
      },
      {
        id: 12,
        name: "mobile-shared",
        status: "healthy",
        dependentEngineers: [],
        riskLevel: "low"
      }
    ]
  },
  {
    id: 4,
    name: "DevOps Team",
    members: 5,
    repositories: [
      {
        id: 13,
        name: "infrastructure",
        status: "at-risk",
        dependentEngineers: ["Grace Lee"],
        riskLevel: "medium",
        detail: "Grace Lee owns 88% of the infrastructure code"
      },
      {
        id: 14,
        name: "ci-cd-pipeline",
        status: "healthy",
        dependentEngineers: [],
        riskLevel: "low"
      },
      {
        id: 15,
        name: "monitoring",
        status: "healthy",
        dependentEngineers: [],
        riskLevel: "low"
      }
    ]
  },
  {
    id: 5,
    name: "Data Science Team",
    members: 7,
    repositories: [
      {
        id: 16,
        name: "ml-pipeline",
        status: "critical",
        dependentEngineers: ["Kelly Thomas"],
        riskLevel: "high",
        detail: "Kelly Thomas is the only contributor with domain knowledge"
      },
      {
        id: 17,
        name: "data-warehouse",
        status: "healthy",
        dependentEngineers: [],
        riskLevel: "low"
      },
      {
        id: 18,
        name: "analytics-engine",
        status: "at-risk",
        dependentEngineers: ["Olivia Martinez"],
        riskLevel: "medium",
        detail: "Olivia Martinez owns 76% of the analytics code"
      }
    ]
  }
];

const getStatusBadge = (status: string) => {
  switch (status) {
    case "healthy":
      return <Badge variant="default" className="bg-green-600"><CheckCircle2 className="w-3 h-3 mr-1" />Healthy</Badge>;
    case "at-risk":
      return <Badge variant="default" className="bg-yellow-600"><AlertTriangle className="w-3 h-3 mr-1" />At Risk</Badge>;
    case "critical":
      return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" />Critical</Badge>;
    default:
      return <Badge variant="secondary">Unknown</Badge>;
  }
};

const getRiskColor = (riskLevel: string) => {
  switch (riskLevel) {
    case "high":
      return "border-l-4 border-red-500 bg-red-50/50";
    case "medium":
      return "border-l-4 border-yellow-500 bg-yellow-50/50";
    case "low":
      return "border-l-4 border-green-500 bg-green-50/50";
    default:
      return "";
  }
};

export function DependencyMetricsPage() {
  const [selectedTeam, setSelectedTeam] = useState<number | null>(null);

  const totalRepos = teamsData.reduce((sum, team) => sum + team.repositories.length, 0);
  const criticalRepos = teamsData.reduce(
    (sum, team) => sum + team.repositories.filter(r => r.status === "critical").length,
    0
  );
  const atRiskRepos = teamsData.reduce(
    (sum, team) => sum + team.repositories.filter(r => r.status === "at-risk").length,
    0
  );
  const healthyRepos = teamsData.reduce(
    (sum, team) => sum + team.repositories.filter(r => r.status === "healthy").length,
    0
  );

  const selectedTeamData = teamsData.find(team => team.id === selectedTeam);

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="mb-2">Dependency Metrics - Engineer Dependencies</h1>
        <p className="text-muted-foreground">
          Identify repositories that are heavily dependent on specific engineers
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Total Repositories</p>
            <CheckCircle2 className="w-4 h-4 text-muted-foreground" />
          </div>
          <p className="text-2xl mb-1">{totalRepos}</p>
          <p className="text-sm text-muted-foreground">Across {teamsData.length} teams</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Healthy Repos</p>
            <CheckCircle2 className="w-4 h-4 text-[var(--status-success)]" />
          </div>
          <p className="text-2xl mb-1">{healthyRepos}</p>
          <p className="text-sm text-[var(--status-success)]">Good distribution</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">At Risk Repos</p>
            <AlertTriangle className="w-4 h-4 text-[var(--status-warning)]" />
          </div>
          <p className="text-2xl mb-1 text-[var(--status-warning)]">{atRiskRepos}</p>
          <p className="text-sm text-muted-foreground">Needs attention</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Critical Repos</p>
            <XCircle className="w-4 h-4 text-[var(--status-critical)]" />
          </div>
          <p className="text-2xl mb-1 text-[var(--status-critical)]">{criticalRepos}</p>
          <p className="text-sm text-[var(--status-critical)]">Immediate action</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Teams List */}
        <Card className="p-6">
          <h3 className="mb-4">Teams</h3>
          <div className="space-y-2">
            {teamsData.map((team) => {
              const criticalCount = team.repositories.filter(r => r.status === "critical").length;
              const atRiskCount = team.repositories.filter(r => r.status === "at-risk").length;
              
              return (
                <Button
                  key={team.id}
                  variant={selectedTeam === team.id ? "default" : "outline"}
                  className="w-full justify-between"
                  onClick={() => setSelectedTeam(team.id)}
                >
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    <span>{team.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {criticalCount > 0 && (
                      <Badge variant="destructive" className="text-xs">
                        {criticalCount}
                      </Badge>
                    )}
                    {atRiskCount > 0 && (
                      <Badge variant="default" className="bg-yellow-600 text-xs">
                        {atRiskCount}
                      </Badge>
                    )}
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </Button>
              );
            })}
          </div>
        </Card>

        {/* Repository Details */}
        <Card className="p-6 lg:col-span-2">
          {!selectedTeamData ? (
            <div className="flex flex-col items-center justify-center h-full py-12 text-muted-foreground">
              <Users className="w-12 h-12 mb-4" />
              <p>Select a team to view repository dependencies</p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3>{selectedTeamData.name}</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    {selectedTeamData.members} members • {selectedTeamData.repositories.length} repositories
                  </p>
                </div>
                <Badge variant="outline">
                  {selectedTeamData.repositories.filter(r => r.status !== "healthy").length} issues
                </Badge>
              </div>

              <div className="space-y-3">
                {selectedTeamData.repositories.map((repo) => (
                  <div
                    key={repo.id}
                    className={`p-4 rounded-lg border ${getRiskColor(repo.riskLevel)}`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4>{repo.name}</h4>
                          {getStatusBadge(repo.status)}
                        </div>
                        {repo.detail && (
                          <p className="text-sm text-muted-foreground">{repo.detail}</p>
                        )}
                      </div>
                    </div>

                    {repo.dependentEngineers.length > 0 ? (
                      <div className="mt-3 pt-3 border-t">
                        <p className="text-sm mb-2">Dependent on:</p>
                        <div className="flex flex-wrap gap-2">
                          {repo.dependentEngineers.map((engineer, idx) => (
                            <div key={idx} className="flex items-center gap-2 bg-background px-3 py-1.5 rounded-md border">
                              <Avatar className="w-6 h-6">
                                <div className="w-full h-full bg-gradient-to-br from-[var(--gradient-accent-from)] to-[var(--gradient-accent-to)] flex items-center justify-center text-white text-xs">
                                  {engineer.split(' ').map(n => n[0]).join('')}
                                </div>
                              </Avatar>
                              <span className="text-sm">{engineer}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3 pt-3 border-t">
                        <p className="text-sm text-[var(--status-success)] flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4" />
                          Good code distribution across team
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Summary Table */}
      <Card className="p-6 mt-6">
        <h3 className="mb-4">All Critical Dependencies</h3>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Repository</TableHead>
              <TableHead>Team</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Risk Level</TableHead>
              <TableHead>Dependent Engineers</TableHead>
              <TableHead>Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {teamsData.flatMap(team =>
              team.repositories
                .filter(repo => repo.status !== "healthy")
                .map(repo => (
                  <TableRow key={repo.id}>
                    <TableCell>{repo.name}</TableCell>
                    <TableCell>{team.name}</TableCell>
                    <TableCell>{getStatusBadge(repo.status)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          repo.riskLevel === "high" ? "destructive" :
                          repo.riskLevel === "medium" ? "default" :
                          "secondary"
                        }
                        className={repo.riskLevel === "medium" ? "bg-yellow-600" : ""}
                      >
                        {repo.riskLevel}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex -space-x-2">
                        {repo.dependentEngineers.map((engineer, idx) => (
                          <Avatar key={idx} className="w-8 h-8 border-2 border-background">
                            <div className="w-full h-full bg-gradient-to-br from-[var(--gradient-accent-from)] to-[var(--gradient-accent-to)] flex items-center justify-center text-white text-xs">
                              {engineer.split(' ').map(n => n[0]).join('')}
                            </div>
                          </Avatar>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-md">
                      <p className="text-sm text-muted-foreground">{repo.detail}</p>
                    </TableCell>
                  </TableRow>
                ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
