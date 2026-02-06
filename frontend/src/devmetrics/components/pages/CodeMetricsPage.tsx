import { Card } from "../ui/card";
import { Badge } from "../ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { Avatar } from "../ui/avatar";
import { Progress } from "../ui/progress";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { TrendingUp, TrendingDown, Code, GitCommit, Users, Search, AlertCircle, CheckCircle2 } from "lucide-react";
import { useState } from "react";

const engineerCodingActivity = [
  {
    id: 1,
    name: "Emma Davis",
    team: "Backend Team",
    productivity: 95,
    commits: 234,
    linesOfCode: 12450,
    featuresBuilt: 18,
    bugsFixes: 12,
    codeImportance: "critical",
    isActive: true,
    lastCommit: "2 hours ago"
  },
  {
    id: 2,
    name: "Frank Miller",
    team: "Frontend Team",
    productivity: 92,
    commits: 201,
    linesOfCode: 11230,
    featuresBuilt: 22,
    bugsFixes: 15,
    codeImportance: "high",
    isActive: true,
    lastCommit: "1 hour ago"
  },
  {
    id: 3,
    name: "Grace Lee",
    team: "DevOps Team",
    productivity: 89,
    commits: 178,
    linesOfCode: 9870,
    featuresBuilt: 14,
    bugsFixes: 8,
    codeImportance: "critical",
    isActive: true,
    lastCommit: "3 hours ago"
  },
  {
    id: 4,
    name: "Henry Wilson",
    team: "Backend Team",
    productivity: 87,
    commits: 189,
    linesOfCode: 10340,
    featuresBuilt: 16,
    bugsFixes: 11,
    codeImportance: "high",
    isActive: true,
    lastCommit: "5 hours ago"
  },
  {
    id: 5,
    name: "Ivy Martinez",
    team: "Mobile Team",
    productivity: 85,
    commits: 167,
    linesOfCode: 9120,
    featuresBuilt: 19,
    bugsFixes: 14,
    codeImportance: "high",
    isActive: true,
    lastCommit: "4 hours ago"
  },
  {
    id: 6,
    name: "Jack Anderson",
    team: "Frontend Team",
    productivity: 83,
    commits: 156,
    linesOfCode: 8650,
    featuresBuilt: 15,
    bugsFixes: 9,
    codeImportance: "medium",
    isActive: true,
    lastCommit: "1 day ago"
  },
  {
    id: 7,
    name: "Kelly Thomas",
    team: "Data Science Team",
    productivity: 81,
    commits: 143,
    linesOfCode: 7890,
    featuresBuilt: 12,
    bugsFixes: 7,
    codeImportance: "high",
    isActive: true,
    lastCommit: "6 hours ago"
  },
  {
    id: 8,
    name: "Liam Taylor",
    team: "Mobile Team",
    productivity: 79,
    commits: 134,
    linesOfCode: 7340,
    featuresBuilt: 11,
    bugsFixes: 6,
    codeImportance: "medium",
    isActive: true,
    lastCommit: "8 hours ago"
  },
  {
    id: 9,
    name: "Mia Garcia",
    team: "Frontend Team",
    productivity: 76,
    commits: 123,
    linesOfCode: 6780,
    featuresBuilt: 13,
    bugsFixes: 8,
    codeImportance: "medium",
    isActive: true,
    lastCommit: "12 hours ago"
  },
  {
    id: 10,
    name: "Noah Rodriguez",
    team: "Backend Team",
    productivity: 74,
    commits: 118,
    linesOfCode: 6320,
    featuresBuilt: 10,
    bugsFixes: 5,
    codeImportance: "medium",
    isActive: true,
    lastCommit: "7 hours ago"
  },
  {
    id: 11,
    name: "Olivia Martinez",
    team: "Data Science Team",
    productivity: 72,
    commits: 112,
    linesOfCode: 5890,
    featuresBuilt: 9,
    bugsFixes: 4,
    codeImportance: "low",
    isActive: true,
    lastCommit: "1 day ago"
  },
  {
    id: 12,
    name: "Paul Hernandez",
    team: "DevOps Team",
    productivity: 45,
    commits: 45,
    linesOfCode: 2340,
    featuresBuilt: 3,
    bugsFixes: 2,
    codeImportance: "low",
    isActive: false,
    lastCommit: "2 weeks ago"
  },
  {
    id: 13,
    name: "Rachel Jackson",
    team: "QA Team",
    productivity: 38,
    commits: 32,
    linesOfCode: 1890,
    featuresBuilt: 2,
    bugsFixes: 1,
    codeImportance: "low",
    isActive: false,
    lastCommit: "3 weeks ago"
  },
  {
    id: 14,
    name: "Sam Martin",
    team: "Frontend Team",
    productivity: 25,
    commits: 18,
    linesOfCode: 980,
    featuresBuilt: 1,
    bugsFixes: 0,
    codeImportance: "low",
    isActive: false,
    lastCommit: "1 month ago"
  }
];

const getImportanceBadgeColor = (importance: string) => {
  switch (importance) {
    case "critical": return "destructive";
    case "high": return "default";
    case "medium": return "secondary";
    case "low": return "outline";
    default: return "secondary";
  }
};

const getProductivityColor = (productivity: number) => {
  if (productivity >= 80) return "text-[var(--status-success)]";
  if (productivity >= 60) return "text-[var(--status-warning)]";
  return "text-[var(--status-critical)]";
};

export function CodeMetricsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [teamFilter, setTeamFilter] = useState("all");

  const filteredEngineers = engineerCodingActivity.filter(engineer => {
    const matchesSearch = engineer.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTeam = teamFilter === "all" || engineer.team === teamFilter;
    return matchesSearch && matchesTeam;
  });

  const activeEngineers = engineerCodingActivity.filter(e => e.isActive).length;
  const inactiveEngineers = engineerCodingActivity.filter(e => !e.isActive).length;
  const avgProductivity = Math.round(
    engineerCodingActivity.reduce((sum, e) => sum + e.productivity, 0) / engineerCodingActivity.length
  );

  const teams = ["all", ...Array.from(new Set(engineerCodingActivity.map((engineer) => engineer.team)))];

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="mb-2">Code Metrics - Everyone Should Code</h1>
        <p className="text-muted-foreground">
          Track individual engineer coding activity and ensure everyone is actively contributing
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Total Engineers</p>
            <Users className="w-4 h-4 text-muted-foreground" />
          </div>
          <p className="text-2xl mb-1">{engineerCodingActivity.length}</p>
          <p className="text-sm text-muted-foreground">Tracked developers</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Active Coders</p>
            <CheckCircle2 className="w-4 h-4 text-[var(--status-success)]" />
          </div>
          <p className="text-2xl mb-1">{activeEngineers}</p>
          <div className="flex items-center gap-1 text-sm text-[var(--status-success)]">
            <TrendingUp className="w-4 h-4" />
            <span>Commits this week</span>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Inactive Coders</p>
            <AlertCircle className="w-4 h-4 text-[var(--status-critical)]" />
          </div>
          <p className="text-2xl mb-1 text-[var(--status-critical)]">{inactiveEngineers}</p>
          <p className="text-sm text-muted-foreground">Needs attention</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Avg Productivity</p>
            <Code className="w-4 h-4 text-muted-foreground" />
          </div>
          <p className="text-2xl mb-1">{avgProductivity}%</p>
          <div className="flex items-center gap-1 text-sm text-[var(--status-success)]">
            <TrendingUp className="w-4 h-4" />
            <span>+5% this month</span>
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search engineers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={teamFilter} onValueChange={setTeamFilter}>
            <SelectTrigger className="w-full md:w-[200px]">
              <SelectValue placeholder="Filter by team" />
            </SelectTrigger>
            <SelectContent>
              {teams.map(team => (
                <SelectItem key={team} value={team}>
                  {team === "all" ? "All Teams" : team}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Engineer</TableHead>
              <TableHead>Team</TableHead>
              <TableHead className="text-center">Productivity</TableHead>
              <TableHead className="text-center">Commits</TableHead>
              <TableHead className="text-center">Lines of Code</TableHead>
              <TableHead className="text-center">Features Built</TableHead>
              <TableHead className="text-center">Bug Fixes</TableHead>
              <TableHead className="text-center">Code Importance</TableHead>
              <TableHead>Last Commit</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredEngineers.map((engineer) => (
              <TableRow key={engineer.id} className={!engineer.isActive ? "bg-red-50/50" : ""}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar className="w-8 h-8">
                      <div className="w-full h-full bg-gradient-to-br from-[var(--gradient-accent-from)] to-[var(--gradient-accent-to)] flex items-center justify-center text-white text-xs">
                        {engineer.name.split(' ').map(n => n[0]).join('')}
                      </div>
                    </Avatar>
                    <span>{engineer.name}</span>
                  </div>
                </TableCell>
                <TableCell>{engineer.team}</TableCell>
                <TableCell className="text-center">
                  <div className="flex flex-col items-center gap-2">
                    <span className={getProductivityColor(engineer.productivity)}>
                      {engineer.productivity}%
                    </span>
                    <Progress value={engineer.productivity} className="w-20 h-1.5" />
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <GitCommit className="w-3 h-3" />
                    {engineer.commits}
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <Code className="w-3 h-3" />
                    {engineer.linesOfCode.toLocaleString()}
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant="outline">{engineer.featuresBuilt}</Badge>
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant="outline">{engineer.bugsFixes}</Badge>
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant={getImportanceBadgeColor(engineer.codeImportance)}>
                    {engineer.codeImportance}
                  </Badge>
                </TableCell>
                <TableCell>{engineer.lastCommit}</TableCell>
                <TableCell>
                  {engineer.isActive ? (
                    <Badge variant="default" className="bg-green-600">
                      <CheckCircle2 className="w-3 h-3 mr-1" />
                      Active
                    </Badge>
                  ) : (
                    <Badge variant="destructive">
                      <AlertCircle className="w-3 h-3 mr-1" />
                      Inactive
                    </Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {filteredEngineers.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            No engineers found matching your filters
          </div>
        )}
      </Card>
    </div>
  );
}
