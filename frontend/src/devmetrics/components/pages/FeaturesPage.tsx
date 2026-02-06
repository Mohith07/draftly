import { Card } from "../ui/card";
import { Badge } from "../ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Progress } from "../ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { 
  Search, 
  Star, 
  TrendingUp, 
  TrendingDown, 
  Sparkles,
  Users,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle
} from "lucide-react";
import { useState } from "react";

export const featuresData = [
  {
    id: 1,
    name: "Real-time Collaboration",
    description: "Enable multiple users to collaborate on documents simultaneously",
    team: "Frontend Team",
    status: "completed",
    progress: 100,
    importance: "critical",
    customerReception: 95,
    customerFeedback: "Excellent",
    startDate: "2024-08-15",
    completionDate: "2024-10-20",
    engineers: ["Frank Miller", "Jack Anderson", "Mia Garcia"],
    impact: "High user engagement increased by 45%"
  },
  {
    id: 2,
    name: "Advanced Search & Filtering",
    description: "Implement powerful search with filters and facets",
    team: "Backend Team",
    status: "completed",
    progress: 100,
    importance: "high",
    customerReception: 88,
    customerFeedback: "Very Good",
    startDate: "2024-09-01",
    completionDate: "2024-11-05",
    engineers: ["Emma Davis", "Henry Wilson"],
    impact: "Search usage up 60%, reduced support tickets by 30%"
  },
  {
    id: 3,
    name: "Mobile Offline Mode",
    description: "Allow users to work offline and sync when connected",
    team: "Mobile Team",
    status: "in-progress",
    progress: 75,
    importance: "critical",
    customerReception: null,
    customerFeedback: "Not Released",
    startDate: "2024-10-01",
    completionDate: null,
    engineers: ["Ivy Martinez", "Liam Taylor"],
    impact: "Expected to increase mobile DAU by 35%"
  },
  {
    id: 4,
    name: "AI-Powered Recommendations",
    description: "Machine learning based content recommendations",
    team: "Data Science Team",
    status: "in-progress",
    progress: 60,
    importance: "high",
    customerReception: null,
    customerFeedback: "Beta Testing",
    startDate: "2024-09-15",
    completionDate: null,
    engineers: ["Kelly Thomas", "Olivia Martinez"],
    impact: "Beta users show 25% increase in content discovery"
  },
  {
    id: 5,
    name: "Automated CI/CD Pipeline",
    description: "Fully automated deployment pipeline with rollback",
    team: "DevOps Team",
    status: "completed",
    progress: 100,
    importance: "critical",
    customerReception: null,
    customerFeedback: "Internal Tool",
    startDate: "2024-07-01",
    completionDate: "2024-09-30",
    engineers: ["Grace Lee", "Paul Hernandez"],
    impact: "Deployment time reduced from 2h to 15min"
  },
  {
    id: 6,
    name: "Dark Mode",
    description: "Implement dark mode across all platforms",
    team: "Frontend Team",
    status: "completed",
    progress: 100,
    importance: "medium",
    customerReception: 92,
    customerFeedback: "Excellent",
    startDate: "2024-08-20",
    completionDate: "2024-10-10",
    engineers: ["Frank Miller", "Mia Garcia"],
    impact: "User satisfaction score increased by 18%"
  },
  {
    id: 7,
    name: "Payment Gateway Integration",
    description: "Support multiple payment providers",
    team: "Backend Team",
    status: "completed",
    progress: 100,
    importance: "critical",
    customerReception: 85,
    customerFeedback: "Good",
    startDate: "2024-06-01",
    completionDate: "2024-08-30",
    engineers: ["Emma Davis", "Henry Wilson", "Noah Rodriguez"],
    impact: "Conversion rate improved by 22%"
  },
  {
    id: 8,
    name: "Widget Customization",
    description: "Allow users to customize dashboard widgets",
    team: "Frontend Team",
    status: "in-progress",
    progress: 45,
    importance: "medium",
    customerReception: null,
    customerFeedback: "Not Released",
    startDate: "2024-10-15",
    completionDate: null,
    engineers: ["Jack Anderson"],
    impact: "Expected to improve user personalization"
  },
  {
    id: 9,
    name: "Biometric Authentication",
    description: "Face ID and fingerprint login support",
    team: "Mobile Team",
    status: "completed",
    progress: 100,
    importance: "high",
    customerReception: 90,
    customerFeedback: "Very Good",
    startDate: "2024-07-15",
    completionDate: "2024-09-20",
    engineers: ["Ivy Martinez", "Liam Taylor"],
    impact: "Login success rate improved to 98%"
  },
  {
    id: 10,
    name: "Performance Monitoring Dashboard",
    description: "Real-time system performance monitoring",
    team: "DevOps Team",
    status: "in-progress",
    progress: 80,
    importance: "high",
    customerReception: null,
    customerFeedback: "Internal Tool",
    startDate: "2024-09-01",
    completionDate: null,
    engineers: ["Grace Lee"],
    impact: "Reduced incident response time by 40%"
  },
  {
    id: 11,
    name: "Social Media Integration",
    description: "Share content to social platforms",
    team: "Frontend Team",
    status: "planning",
    progress: 10,
    importance: "low",
    customerReception: null,
    customerFeedback: "Not Started",
    startDate: "2024-11-01",
    completionDate: null,
    engineers: [],
    impact: "Expected to increase viral sharing"
  },
  {
    id: 12,
    name: "Advanced Analytics Engine",
    description: "Comprehensive analytics and reporting",
    team: "Data Science Team",
    status: "in-progress",
    progress: 55,
    importance: "critical",
    customerReception: null,
    customerFeedback: "Beta Testing",
    startDate: "2024-08-01",
    completionDate: null,
    engineers: ["Kelly Thomas", "Olivia Martinez", "Paul Hernandez"],
    impact: "Beta: 70% of users find insights valuable"
  }
];

const getStatusBadge = (status: string) => {
  switch (status) {
    case "completed":
      return <Badge variant="default" className="bg-green-600"><CheckCircle2 className="w-3 h-3 mr-1" />Completed</Badge>;
    case "in-progress":
      return <Badge variant="default" className="bg-blue-600"><Clock className="w-3 h-3 mr-1" />In Progress</Badge>;
    case "planning":
      return <Badge variant="secondary"><AlertCircle className="w-3 h-3 mr-1" />Planning</Badge>;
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

export function FeaturesPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [teamFilter, setTeamFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const filteredFeatures = featuresData.filter(feature => {
    const matchesSearch = feature.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         feature.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTeam = teamFilter === "all" || feature.team === teamFilter;
    const matchesStatus = statusFilter === "all" || feature.status === statusFilter;
    return matchesSearch && matchesTeam && matchesStatus;
  });

  const completedFeatures = featuresData.filter(f => f.status === "completed").length;
  const inProgressFeatures = featuresData.filter(f => f.status === "in-progress").length;
  const planningFeatures = featuresData.filter(f => f.status === "planning").length;
  const avgCustomerReception = Math.round(
    featuresData
      .filter(f => f.customerReception !== null)
      .reduce((sum, f) => sum + (f.customerReception || 0), 0) /
    featuresData.filter(f => f.customerReception !== null).length
  );

  const teams = ["all", ...Array.from(new Set(featuresData.map((feature) => feature.team)))];
  const statuses = ["all", "completed", "in-progress", "planning"];

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="mb-2">Features</h1>
        <p className="text-muted-foreground">
          Track all features being built and customer reception metrics
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Total Features</p>
            <Sparkles className="w-4 h-4 text-muted-foreground" />
          </div>
          <p className="text-2xl mb-1">{featuresData.length}</p>
          <p className="text-sm text-muted-foreground">All time</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Completed</p>
            <CheckCircle2 className="w-4 h-4 text-[var(--status-success)]" />
          </div>
          <p className="text-2xl mb-1">{completedFeatures}</p>
          <p className="text-sm text-[var(--status-success)]">Shipped to production</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">In Progress</p>
            <Clock className="w-4 h-4 text-[var(--status-info)]" />
          </div>
          <p className="text-2xl mb-1">{inProgressFeatures}</p>
          <p className="text-sm text-[var(--status-info)]">Active development</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Avg Customer Reception</p>
            <Star className="w-4 h-4 text-[var(--status-warning)]" />
          </div>
          <p className="text-2xl mb-1">{avgCustomerReception}%</p>
          <div className="flex items-center gap-1 text-sm text-[var(--status-success)]">
            <TrendingUp className="w-4 h-4" />
            <span>Positive feedback</span>
          </div>
        </Card>
      </div>

      <Tabs defaultValue="all" className="mb-6">
        <TabsList>
          <TabsTrigger value="all">All Features</TabsTrigger>
          <TabsTrigger value="completed">Completed</TabsTrigger>
          <TabsTrigger value="in-progress">In Progress</TabsTrigger>
          <TabsTrigger value="planning">Planning</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-6">
          <Card className="p-6">
            <div className="flex flex-col md:flex-row gap-4 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search features..."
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
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full md:w-[200px]">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  {statuses.map(status => (
                    <SelectItem key={status} value={status}>
                      {status === "all" ? "All Status" : status.charAt(0).toUpperCase() + status.slice(1).replace('-', ' ')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Feature Name</TableHead>
                  <TableHead>Team</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-center">Progress</TableHead>
                  <TableHead>Importance</TableHead>
                  <TableHead>Customer Reception</TableHead>
                  <TableHead>Impact</TableHead>
                  <TableHead className="text-center">Engineers</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredFeatures.map((feature) => (
                  <TableRow key={feature.id}>
                    <TableCell>
                      <div>
                        <p>{feature.name}</p>
                        <p className="text-sm text-muted-foreground mt-1">{feature.description}</p>
                      </div>
                    </TableCell>
                    <TableCell>{feature.team}</TableCell>
                    <TableCell>{getStatusBadge(feature.status)}</TableCell>
                    <TableCell className="text-center">
                      <div className="flex flex-col items-center gap-2">
                        <span className="text-sm">{feature.progress}%</span>
                        <Progress value={feature.progress} className="w-20 h-1.5" />
                      </div>
                    </TableCell>
                    <TableCell>{getImportanceBadge(feature.importance)}</TableCell>
                    <TableCell>
                      {getReceptionBadge(feature.customerReception, feature.customerFeedback)}
                    </TableCell>
                    <TableCell className="max-w-xs">
                      <p className="text-sm">{feature.impact}</p>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline">{feature.engineers.length}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {filteredFeatures.length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                No features found matching your filters
              </div>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="completed" className="mt-6">
          <FeaturesList features={featuresData.filter(f => f.status === "completed")} />
        </TabsContent>

        <TabsContent value="in-progress" className="mt-6">
          <FeaturesList features={featuresData.filter(f => f.status === "in-progress")} />
        </TabsContent>

        <TabsContent value="planning" className="mt-6">
          <FeaturesList features={featuresData.filter(f => f.status === "planning")} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function FeaturesList({ features }: { features: typeof featuresData }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {features.map((feature) => (
        <Card key={feature.id} className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <h3 className="mb-1">{feature.name}</h3>
              <p className="text-sm text-muted-foreground">{feature.description}</p>
            </div>
            {getStatusBadge(feature.status)}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Team</span>
              <Badge variant="outline">{feature.team}</Badge>
            </div>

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

            <div className="pt-3 border-t">
              <p className="text-sm mb-2 text-muted-foreground">Impact</p>
              <p className="text-sm">{feature.impact}</p>
            </div>

            {feature.engineers.length > 0 && (
              <div className="pt-3 border-t">
                <p className="text-sm mb-2 text-muted-foreground">Engineers ({feature.engineers.length})</p>
                <div className="flex flex-wrap gap-2">
                  {feature.engineers.map((engineer, idx) => (
                    <Badge key={idx} variant="secondary" className="text-xs">
                      {engineer}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>
      ))}

      {features.length === 0 && (
        <div className="col-span-2 text-center py-12 text-muted-foreground">
          No features in this category
        </div>
      )}
    </div>
  );
}
