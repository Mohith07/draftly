import { Card } from "../ui/card";
import { Badge } from "../ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { Avatar } from "../ui/avatar";
import { Progress } from "../ui/progress";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from "recharts";
import { Trophy, TrendingUp, GitCommit, Code, Award, Star } from "lucide-react";
import { themeTokens } from "../../../styles/tokens";

const topEngineers = [
  {
    id: 1,
    name: "Emma Davis",
    role: "Senior Backend Engineer",
    team: "Backend Team",
    score: 95,
    rank: 1,
    commits: 234,
    prs: 45,
    reviews: 78,
    linesOfCode: 12450,
    trend: "up"
  },
  {
    id: 2,
    name: "Frank Miller",
    role: "Lead Frontend Engineer",
    team: "Frontend Team",
    score: 92,
    rank: 2,
    commits: 201,
    prs: 52,
    reviews: 89,
    linesOfCode: 11230,
    trend: "up"
  },
  {
    id: 3,
    name: "Grace Lee",
    role: "Senior DevOps Engineer",
    team: "DevOps Team",
    score: 89,
    rank: 3,
    commits: 178,
    prs: 38,
    reviews: 67,
    linesOfCode: 9870,
    trend: "stable"
  },
  {
    id: 4,
    name: "Henry Wilson",
    role: "Backend Engineer",
    team: "Backend Team",
    score: 87,
    rank: 4,
    commits: 189,
    prs: 41,
    reviews: 72,
    linesOfCode: 10340,
    trend: "up"
  },
  {
    id: 5,
    name: "Ivy Martinez",
    role: "Senior Mobile Engineer",
    team: "Mobile Team",
    score: 85,
    rank: 5,
    commits: 167,
    prs: 36,
    reviews: 64,
    linesOfCode: 9120,
    trend: "down"
  },
  {
    id: 6,
    name: "Jack Anderson",
    role: "Frontend Engineer",
    team: "Frontend Team",
    score: 83,
    rank: 6,
    commits: 156,
    prs: 34,
    reviews: 58,
    linesOfCode: 8650,
    trend: "up"
  },
  {
    id: 7,
    name: "Kelly Thomas",
    role: "Data Scientist",
    team: "Data Science Team",
    score: 81,
    rank: 7,
    commits: 143,
    prs: 29,
    reviews: 51,
    linesOfCode: 7890,
    trend: "stable"
  },
  {
    id: 8,
    name: "Liam Taylor",
    role: "Mobile Engineer",
    team: "Mobile Team",
    score: 79,
    rank: 8,
    commits: 134,
    prs: 27,
    reviews: 48,
    linesOfCode: 7340,
    trend: "up"
  }
];

const scoringCategories = [
  { category: "Code Quality", weight: 25 },
  { category: "Collaboration", weight: 20 },
  { category: "Productivity", weight: 20 },
  { category: "Innovation", weight: 15 },
  { category: "Documentation", weight: 10 },
  { category: "Mentorship", weight: 10 }
];

const teamAverageScores = [
  { team: "Backend Team", score: 88 },
  { team: "Frontend Team", score: 85 },
  { team: "Mobile Team", score: 82 },
  { team: "DevOps Team", score: 84 },
  { team: "Data Science Team", score: 79 }
];

const monthlyScoreTrend = [
  { month: "May", avgScore: 78 },
  { month: "Jun", avgScore: 80 },
  { month: "Jul", avgScore: 82 },
  { month: "Aug", avgScore: 81 },
  { month: "Sep", avgScore: 84 },
  { month: "Oct", avgScore: 86 },
  { month: "Nov", avgScore: 85 }
];

export function EngineersScoringPage() {
  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="mb-2">Engineers Scoring</h1>
        <p className="text-muted-foreground">
          Performance metrics and rankings for all engineers
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Average Score</p>
            <Award className="w-4 h-4 text-muted-foreground" />
          </div>
          <p className="text-2xl mb-1">85</p>
          <div className="flex items-center gap-1 text-sm text-[var(--status-success)]">
            <TrendingUp className="w-4 h-4" />
            <span>+3 pts this month</span>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Top Performer</p>
            <Trophy className="w-4 h-4 text-[var(--status-warning)]" />
          </div>
          <p className="text-2xl mb-1">Emma Davis</p>
          <p className="text-sm text-muted-foreground">Score: 95</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Total Engineers</p>
            <Star className="w-4 h-4 text-muted-foreground" />
          </div>
          <p className="text-2xl mb-1">42</p>
          <p className="text-sm text-muted-foreground">Across 5 teams</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">High Performers</p>
            <TrendingUp className="w-4 h-4 text-[var(--status-success)]" />
          </div>
          <p className="text-2xl mb-1">18</p>
          <p className="text-sm text-muted-foreground">Score {'>'} 80</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <Card className="p-6">
          <h3 className="mb-4">Team Average Scores</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={teamAverageScores} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" domain={[0, 100]} />
              <YAxis dataKey="team" type="category" width={120} />
              <Tooltip />
              <Bar dataKey="score" fill={themeTokens.colors.chart.accent} radius={[0, 8, 8, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card className="p-6">
          <h3 className="mb-4">Average Score Trend</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={monthlyScoreTrend}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis domain={[0, 100]} />
              <Tooltip />
              <Line type="monotone" dataKey="avgScore" stroke={themeTokens.colors.chart.accent} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <Card className="p-6">
          <h3 className="mb-4">Scoring Categories</h3>
          <div className="space-y-4">
            {scoringCategories.map((category, idx) => (
              <div key={idx} className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm">{category.category}</span>
                  <Badge variant="secondary">{category.weight}%</Badge>
                </div>
                <Progress value={category.weight * 4} className="h-2" />
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3>Top 3 Engineers</h3>
            <Trophy className="w-5 h-5 text-[var(--status-warning)]" />
          </div>
          <div className="space-y-4">
            {topEngineers.slice(0, 3).map((engineer) => (
              <div key={engineer.id} className="flex items-center gap-4 p-4 bg-secondary/30 rounded-lg">
                <div className="flex items-center gap-3 flex-1">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    engineer.rank === 1 ? 'bg-yellow-500' : 
                    engineer.rank === 2 ? 'bg-gray-400' : 
                    'bg-orange-600'
                  } text-white`}>
                    {engineer.rank}
                  </div>
                  <Avatar className="w-12 h-12">
                    <div className="w-full h-full bg-gradient-to-br from-[var(--gradient-accent-from)] to-[var(--gradient-accent-to)] flex items-center justify-center text-white">
                      {engineer.name.split(' ').map(n => n[0]).join('')}
                    </div>
                  </Avatar>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p>{engineer.name}</p>
                      <Badge variant="outline" className="text-xs">{engineer.team}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{engineer.role}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl">{engineer.score}</p>
                  <p className="text-xs text-muted-foreground">score</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3>All Engineers Leaderboard</h3>
          <Badge variant="outline">Top Performers</Badge>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Rank</TableHead>
              <TableHead>Engineer</TableHead>
              <TableHead>Team</TableHead>
              <TableHead className="text-center">Score</TableHead>
              <TableHead className="text-center">Commits</TableHead>
              <TableHead className="text-center">PRs</TableHead>
              <TableHead className="text-center">Reviews</TableHead>
              <TableHead className="text-center">Lines of Code</TableHead>
              <TableHead>Trend</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {topEngineers.map((engineer) => (
              <TableRow key={engineer.id}>
                <TableCell>
                  <div className="flex items-center justify-center">
                    {engineer.rank <= 3 ? (
                      <Trophy className={`w-5 h-5 ${
                        engineer.rank === 1 ? 'text-yellow-500' :
                        engineer.rank === 2 ? 'text-gray-400' :
                        'text-orange-600'
                      }`} />
                    ) : (
                      <span className="text-muted-foreground">#{engineer.rank}</span>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar className="w-8 h-8">
                      <div className="w-full h-full bg-gradient-to-br from-[var(--gradient-accent-from)] to-[var(--gradient-accent-to)] flex items-center justify-center text-white text-xs">
                        {engineer.name.split(' ').map(n => n[0]).join('')}
                      </div>
                    </Avatar>
                    <div>
                      <p>{engineer.name}</p>
                      <p className="text-xs text-muted-foreground">{engineer.role}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>{engineer.team}</TableCell>
                <TableCell className="text-center">
                  <Badge variant={engineer.score >= 90 ? "default" : "secondary"}>
                    {engineer.score}
                  </Badge>
                </TableCell>
                <TableCell className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <GitCommit className="w-3 h-3" />
                    {engineer.commits}
                  </div>
                </TableCell>
                <TableCell className="text-center">{engineer.prs}</TableCell>
                <TableCell className="text-center">{engineer.reviews}</TableCell>
                <TableCell className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <Code className="w-3 h-3" />
                    {engineer.linesOfCode.toLocaleString()}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={
                    engineer.trend === "up" ? "default" :
                    engineer.trend === "down" ? "destructive" :
                    "secondary"
                  }>
                    {engineer.trend === "up" && <TrendingUp className="w-3 h-3 mr-1" />}
                    {engineer.trend}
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
