import { Card } from "../ui/card";
import { Badge } from "../ui/badge";
import { Avatar } from "../ui/avatar";
import { Button } from "../ui/button";
import { Progress } from "../ui/progress";
import { Users, GitBranch, CheckCircle2, Sparkles, ArrowLeft, Star } from "lucide-react";
import { useState } from "react";
import { featuresData } from "./FeaturesPage";

const teams = [
  {
    id: 1,
    name: "Frontend Team",
    members: 8,
    activeRepos: 12,
    completedTasks: 145,
    status: "active",
    members_list: ["Frank Miller", "Jack Anderson", "Mia Garcia", "Sam Martin"],
    color: "bg-blue-500"
  },
  {
    id: 2,
    name: "Backend Team",
    members: 10,
    activeRepos: 15,
    completedTasks: 203,
    status: "active",
    members_list: ["Emma Davis", "Henry Wilson", "Noah Rodriguez"],
    color: "bg-green-500"
  },
  {
    id: 3,
    name: "DevOps Team",
    members: 5,
    activeRepos: 8,
    completedTasks: 89,
    status: "active",
    members_list: ["Grace Lee", "Paul Hernandez"],
    color: "bg-purple-500"
  },
  {
    id: 4,
    name: "Mobile Team",
    members: 6,
    activeRepos: 10,
    completedTasks: 132,
    status: "active",
    members_list: ["Ivy Martinez", "Liam Taylor"],
    color: "bg-orange-500"
  },
  {
    id: 5,
    name: "Data Science Team",
    members: 7,
    activeRepos: 9,
    completedTasks: 76,
    status: "active",
    members_list: ["Kelly Thomas", "Olivia Martinez"],
    color: "bg-pink-500"
  },
  {
    id: 6,
    name: "QA Team",
    members: 4,
    activeRepos: 6,
    completedTasks: 198,
    status: "active",
    members_list: ["Rachel Jackson", "Sam Martin", "Tina Lee"],
    color: "bg-cyan-500"
  }
];

const getStatusBadge = (status: string) => {
  switch (status) {
    case "completed":
      return <Badge variant="default" className="bg-green-600"><CheckCircle2 className="w-3 h-3 mr-1" />Completed</Badge>;
    case "in-progress":
      return <Badge variant="default" className="bg-blue-600">In Progress</Badge>;
    case "planning":
      return <Badge variant="secondary">Planning</Badge>;
    default:
      return <Badge variant="outline">Unknown</Badge>;
  }
};

const getImportanceBadge = (importance: string) => {
  switch (importance) {
    case "critical":
      return <Badge variant="destructive">Critical</Badge>;
    case "high":
      return <Badge variant="default">High</Badge>;
    case "medium":
      return <Badge variant="secondary">Medium</Badge>;
    case "low":
      return <Badge variant="outline">Low</Badge>;
    default:
      return <Badge variant="outline">Unknown</Badge>;
  }
};

const getReceptionBadge = (reception: number | null, feedback: string) => {
  if (reception === null) {
    return <Badge variant="outline">{feedback}</Badge>;
  }
  if (reception >= 90) {
    return <Badge variant="default" className="bg-green-600">Excellent ({reception}%)</Badge>;
  }
  if (reception >= 80) {
    return <Badge variant="default" className="bg-blue-600">Very Good ({reception}%)</Badge>;
  }
  if (reception >= 70) {
    return <Badge variant="secondary">Good ({reception}%)</Badge>;
  }
  return <Badge variant="outline">Fair ({reception}%)</Badge>;
};

export function TeamsPage() {
  const [selectedTeam, setSelectedTeam] = useState<number | null>(null);

  const selectedTeamData = teams.find(team => team.id === selectedTeam);
  const teamFeatures = selectedTeamData 
    ? featuresData.filter(feature => feature.team === selectedTeamData.name)
    : [];

  const completedFeatures = teamFeatures.filter(f => f.status === "completed").length;
  const inProgressFeatures = teamFeatures.filter(f => f.status === "in-progress").length;

  if (selectedTeam && selectedTeamData) {
    return (
      <div className="p-8">
        <Button
          variant="ghost"
          onClick={() => setSelectedTeam(null)}
          className="mb-6"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Teams
        </Button>

        <div className="mb-8">
          <div className="flex items-center gap-4 mb-2">
            <div className={`w-12 h-12 ${selectedTeamData.color} rounded-lg flex items-center justify-center`}>
              <Users className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1>{selectedTeamData.name}</h1>
              <p className="text-muted-foreground">
                {selectedTeamData.members} members • {teamFeatures.length} features
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">Total Features</p>
              <Sparkles className="w-4 h-4 text-muted-foreground" />
            </div>
            <p className="text-2xl">{teamFeatures.length}</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">Completed</p>
              <CheckCircle2 className="w-4 h-4 text-[var(--status-success)]" />
            </div>
            <p className="text-2xl text-[var(--status-success)]">{completedFeatures}</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">In Progress</p>
              <Sparkles className="w-4 h-4 text-[var(--status-info)]" />
            </div>
            <p className="text-2xl text-[var(--status-info)]">{inProgressFeatures}</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">Team Members</p>
              <Users className="w-4 h-4 text-muted-foreground" />
            </div>
            <p className="text-2xl">{selectedTeamData.members}</p>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {teamFeatures.length > 0 ? (
            teamFeatures.map((feature) => (
              <Card key={feature.id} className="p-6 hover:shadow-lg transition-shadow">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h3 className="mb-1">{feature.name}</h3>
                    <p className="text-sm text-muted-foreground">{feature.description}</p>
                  </div>
                  {getStatusBadge(feature.status)}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Importance</span>
                    {getImportanceBadge(feature.importance)}
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Progress</span>
                    <div className="flex items-center gap-2">
                      <Progress value={feature.progress} className="w-24 h-1.5" />
                      <span className="text-sm">{feature.progress}%</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Customer Reception</span>
                    {getReceptionBadge(feature.customerReception, feature.customerFeedback)}
                  </div>

                  {feature.customerReception && (
                    <div className="flex items-center justify-between pt-2 border-t">
                      <span className="text-sm text-muted-foreground">Customer Score</span>
                      <div className="flex items-center gap-1">
                        <Star className="w-4 h-4 text-[var(--status-warning)] fill-[var(--status-warning)]" />
                        <span className="text-sm">{feature.customerReception}%</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-4 border-t">
                  <p className="text-sm mb-2 text-muted-foreground">Impact</p>
                  <p className="text-sm">{feature.impact}</p>
                </div>

                {feature.engineers.length > 0 && (
                  <div className="mt-4 pt-4 border-t">
                    <p className="text-sm mb-2 text-muted-foreground">Engineers ({feature.engineers.length})</p>
                    <div className="flex -space-x-2">
                      {feature.engineers.map((engineer, idx) => (
                        <Avatar key={idx} className="w-8 h-8 border-2 border-background" title={engineer}>
                          <div className="w-full h-full bg-gradient-to-br from-[var(--gradient-accent-from)] to-[var(--gradient-accent-to)] flex items-center justify-center text-white text-xs">
                            {engineer.split(' ').map(n => n[0]).join('')}
                          </div>
                        </Avatar>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            ))
          ) : (
            <div className="col-span-2 text-center py-12 text-muted-foreground">
              <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No features assigned to this team yet</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="mb-2">Teams Overview</h1>
        <p className="text-muted-foreground">
          Manage and monitor all engineering teams across the organization
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {teams.map((team) => {
          const teamFeaturesList = featuresData.filter(f => f.team === team.name);
          const completedCount = teamFeaturesList.filter(f => f.status === "completed").length;
          const inProgressCount = teamFeaturesList.filter(f => f.status === "in-progress").length;

          return (
            <Card 
              key={team.id} 
              className="p-6 hover:shadow-lg transition-shadow cursor-pointer"
              onClick={() => setSelectedTeam(team.id)}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 ${team.color} rounded-lg flex items-center justify-center`}>
                    <Users className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3>{team.name}</h3>
                    <Badge variant="secondary" className="mt-1">
                      {team.status}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="space-y-4 mt-6">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Team Members</span>
                  <span className="flex items-center gap-1">
                    <Users className="w-4 h-4" />
                    {team.members}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Active Repos</span>
                  <span className="flex items-center gap-1">
                    <GitBranch className="w-4 h-4" />
                    {team.activeRepos}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Features</span>
                  <span className="flex items-center gap-1">
                    <Sparkles className="w-4 h-4" />
                    {teamFeaturesList.length}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Completed</span>
                  <span className="flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4 text-[var(--status-success)]" />
                    {completedCount}
                  </span>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t">
                <p className="text-sm text-muted-foreground mb-2">Team Members</p>
                <div className="flex -space-x-2">
                  {team.members_list.map((member, idx) => (
                    <Avatar key={idx} className="w-8 h-8 border-2 border-background">
                      <div className="w-full h-full bg-gradient-to-br from-[var(--gradient-accent-from)] to-[var(--gradient-accent-to)] flex items-center justify-center text-white text-xs">
                        {member.split(' ').map(n => n[0]).join('')}
                      </div>
                    </Avatar>
                  ))}
                  {team.members > team.members_list.length && (
                    <div className="w-8 h-8 rounded-full border-2 border-background bg-muted flex items-center justify-center text-xs">
                      +{team.members - team.members_list.length}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4">
                <Button variant="outline" className="w-full" onClick={() => setSelectedTeam(team.id)}>
                  View Features
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
