import React from 'react';
import { Button } from '../devmetrics/components/ui/button';
import { Card } from '../devmetrics/components/ui/card';
import { Badge } from '../devmetrics/components/ui/badge';
import { Progress } from '../devmetrics/components/ui/progress';
import {
  BarChart3,
  Users,
  GitBranch,
  Network,
  Award,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  TrendingUp,
  Shield,
  Zap,
  Target,
  Code,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';

interface LandingPageProps {
  onLogin: () => void;
}

export function LandingPage({ onLogin }: LandingPageProps) {
  const chartData = [
    { name: 'Mon', productivity: 85, commits: 45 },
    { name: 'Tue', productivity: 92, commits: 52 },
    { name: 'Wed', productivity: 78, commits: 38 },
    { name: 'Thu', productivity: 95, commits: 58 },
    { name: 'Fri', productivity: 88, commits: 48 },
  ];

  const teamData = [
    { team: 'Backend', score: 92 },
    { team: 'Frontend', score: 88 },
    { team: 'DevOps', score: 85 },
    { team: 'Mobile', score: 90 },
  ];

  const engineers = [
    { name: 'Emma D.', productivity: 95, avatar: 'ED' },
    { name: 'Frank M.', productivity: 92, avatar: 'FM' },
    { name: 'Grace L.', productivity: 89, avatar: 'GL' },
    { name: 'Henry K.', productivity: 87, avatar: 'HK' },
  ];

  const features = [
    {
      icon: Users,
      title: 'Team Analytics',
      description: 'Track team performance, feature completion, and collaboration metrics across all engineering teams.',
    },
    {
      icon: BarChart3,
      title: 'Code Metrics',
      description:
        "Monitor code productivity, commits, and contributions. Embrace the 'everyone should code' philosophy with detailed activity tracking.",
    },
    {
      icon: Network,
      title: 'Dependency Analysis',
      description: 'Identify single points of failure and repository dependencies organized by teams and engineers.',
    },
    {
      icon: Award,
      title: 'Engineer Scoring',
      description: 'Comprehensive scoring system to evaluate and recognize engineering excellence across multiple dimensions.',
    },
    {
      icon: GitBranch,
      title: 'Repository Insights',
      description: 'Detailed repository metrics and analytics to understand codebase health and activity patterns.',
    },
    {
      icon: Target,
      title: 'Resource Optimization',
      description:
        'Make informed decisions about team structure and resource allocation while maintaining engineering velocity and output quality.',
    },
  ];

  const benefits = [
    'Real-time engineering productivity insights',
    'Data-driven decision making',
    'Identify and mitigate technical risks',
    'Transparent performance metrics',
    'Team collaboration visibility',
    'Feature delivery tracking',
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
              <BarChart3 className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h2>DevMetrics</h2>
              <p className="text-xs text-muted-foreground">Engineering Analytics</p>
            </div>
          </div>
          <Button onClick={onLogin} size="lg">
            Sign In
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 px-6">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center space-y-6">
            <Badge className="mx-auto" variant="secondary">
              <Code className="w-3 h-3 mr-1" />
              Everyone Should Code
            </Badge>
            <h1 className="text-5xl max-w-4xl mx-auto">
              Engineering Analytics for Teams Where Everyone Contributes
            </h1>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Track code contributions across all roles - from engineers to managers to designers.
              Measure productivity, identify risks, and maintain a culture where everyone stays technical.
            </p>
            <div className="flex gap-4 justify-center pt-4">
              <Button onClick={onLogin} size="lg">
                Get Started
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
              <Button variant="outline" size="lg">
                Learn More
              </Button>
            </div>
          </div>

          {/* Dashboard Preview */}
          <div className="mt-16">
            <Card className="p-8 bg-card border-2 shadow-2xl">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="mb-1">Everyone Should Code</h2>
                  <p className="text-muted-foreground">AI-powered commit analysis tracking participation and code impact across your team</p>
                </div>
                <Badge variant="secondary" className="h-fit">
                  <TrendingUp className="w-3 h-3 mr-1" />
                  98% Team Participation
                </Badge>
              </div>

              <div className="grid gap-3">
                {[
                  { name: 'Emma Davis', role: 'Senior Backend Engineer', commits: 234, activity: 95, criticality: 'critical', criticalityLabel: 'Critical Impact', status: 'active' },
                  { name: 'Henry Kim', role: 'Engineering Manager', commits: 145, activity: 87, criticality: 'high', criticalityLabel: 'High Impact', status: 'active' },
                  { name: 'Iris Chen', role: 'Product Manager', commits: 89, activity: 68, criticality: 'medium', criticalityLabel: 'Medium Impact', status: 'active' },
                  { name: 'Kelly Brown', role: 'Designer', commits: 42, activity: 45, criticality: 'low', criticalityLabel: 'Documentation', status: 'active' },
                  { name: 'Leo Martinez', role: 'QA Engineer', commits: 98, activity: 72, criticality: 'high', criticalityLabel: 'High Impact', status: 'active' },
                ].map((engineer, index) => (
                  <div key={index} className="flex items-center gap-4 p-4 bg-muted/50 rounded-lg hover:bg-muted transition-colors">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white text-xs flex-shrink-0">
                      {engineer.name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="truncate">{engineer.name}</p>
                        <span className="text-xs text-muted-foreground">·</span>
                        <span className="text-xs text-muted-foreground truncate">{engineer.role}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <Progress value={engineer.activity} className="h-2 flex-1" />
                        <span className="text-xs text-muted-foreground whitespace-nowrap">{engineer.activity}%</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <div className="text-right">
                        <p className="text-sm">{engineer.commits}</p>
                        <p className="text-xs text-muted-foreground">commits</p>
                      </div>
                      <Badge
                        variant={engineer.criticality === 'critical' ? 'default' : engineer.criticality === 'high' ? 'secondary' : 'outline'}
                        className={criticalityClassNames[engineer.criticality]}
                      >
                        {engineer.criticalityLabel}
                      </Badge>
                      <div className="w-2 h-2 rounded-full bg-green-500" title="Active" />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 p-4 bg-primary/5 rounded-lg border border-primary/20">
                <div className="flex items-start gap-3">
                  <Sparkles className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                  <div>
                    <h4 className="mb-1">AI-Powered Commit Intelligence</h4>
                    <p className="text-sm text-muted-foreground">
                      Our LLM analyzes every commit to understand its criticality and business impact.
                      From managers to designers, track not just who codes, but the significance of their contributions.
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 px-6 bg-muted/30">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center mb-12">
            <h2 className="text-4xl mb-4">Powerful Features for Engineering Teams</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Everything you need to track, analyze, and improve your engineering organization's performance.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card key={feature.title} className="p-6 hover:shadow-lg transition-shadow">
                  <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                    <Icon className="w-6 h-6 text-primary" />
                  </div>
                  <h3 className="mb-2">{feature.title}</h3>
                  <p className="text-muted-foreground">{feature.description}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-20 px-6">
        <div className="container mx-auto max-w-6xl">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <Badge className="mb-4" variant="secondary">
                <Shield className="w-3 h-3 mr-1" />
                Why DevMetrics
              </Badge>
              <h2 className="text-4xl mb-4">
                Built for Engineering Leaders
              </h2>
              <p className="text-muted-foreground mb-6">
                DevMetrics provides actionable insights into your engineering organization,
                helping you identify bottlenecks, celebrate wins, and make informed decisions
                about resource allocation and priorities.
              </p>
              <ul className="space-y-3">
                {benefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Card className="p-8 bg-gradient-to-br from-primary/5 to-transparent border-primary/20">
              <div className="space-y-6">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center flex-shrink-0">
                    <BarChart3 className="w-6 h-6 text-primary-foreground" />
                  </div>
                  <div>
                    <h3 className="mb-2">Code Productivity Philosophy</h3>
                    <p className="text-muted-foreground">
                      Embracing "everyone should code" - track contributions across all engineers
                      to promote active development participation.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center flex-shrink-0">
                    <Network className="w-6 h-6 text-primary-foreground" />
                  </div>
                  <div>
                    <h3 className="mb-2">Risk Management</h3>
                    <p className="text-muted-foreground">
                      Identify single points of failure and dependency risks before they become
                      critical issues.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center flex-shrink-0">
                    <Sparkles className="w-6 h-6 text-primary-foreground" />
                  </div>
                  <div>
                    <h3 className="mb-2">Feature Visibility</h3>
                    <p className="text-muted-foreground">
                      Track feature importance, customer reception, and completion status
                      in one centralized view.
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-6 bg-primary text-primary-foreground">
        <div className="container mx-auto max-w-4xl text-center">
          <h2 className="text-4xl mb-4">
            Ready to Transform Your Engineering Analytics?
          </h2>
          <p className="text-xl mb-8 opacity-90">
            Join engineering teams making data-driven decisions with DevMetrics.
          </p>
          <Button
            onClick={onLogin}
            size="lg"
            variant="secondary"
          >
            Get Started Now
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-card py-8 px-6">
        <div className="container mx-auto max-w-6xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-primary-foreground" />
              </div>
              <div>
                <h3>DevMetrics</h3>
                <p className="text-xs text-muted-foreground">Engineering Analytics Platform</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              © 2025 DevMetrics. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
