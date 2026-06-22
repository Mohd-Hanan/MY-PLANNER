import React from "react";
import {
  useGetDashboardSummary,
  useGetTasks,
  useGetProductivityTrend,
  useGetCategoryBreakdown,
  useGetSchedules,
  useCompleteTask,
  getGetTasksQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2, ListTodo, CalendarClock, Flame, TrendingUp, Circle, Calendar,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar, Legend,
} from "recharts";
import { format } from "date-fns";
import { toast } from "@/hooks/use-toast";

const COLORS = ["#4F46E5", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899"];

export default function Dashboard() {
  const queryClient = useQueryClient();
  const today = format(new Date(), "yyyy-MM-dd");

  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary();
  const { data: todayTasks, isLoading: tasksLoading } = useGetTasks({ date: today });
  const { data: allTasks } = useGetTasks();
  const { data: trend } = useGetProductivityTrend();
  const { data: breakdown } = useGetCategoryBreakdown();
  const { data: todaySchedules } = useGetSchedules({ date: today });
  const completeTask = useCompleteTask();

  const handleComplete = (id: number) => {
    completeTask.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({ date: today }) });
        toast({ title: "Task completed!" });
      },
    });
  };

  const chartData = (trend || []).map((d: any) => ({
    date: new Date(d.date).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    score: d.score,
    completed: d.completed,
  }));

  const highPriorityPending = (allTasks || []).filter(
    (t: any) => t.priority === "high" && t.status !== "completed"
  ).length;

  const completedToday = (todayTasks || []).filter((t: any) => t.status === "completed").length;

  const upcomingEvents = (todaySchedules || []).filter((s: any) => !s.completed).length;

  if (summaryLoading || tasksLoading) {
    return (
      <div className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2"><div className="h-4 bg-muted rounded animate-pulse w-24" /></CardHeader>
              <CardContent><div className="h-8 bg-muted rounded animate-pulse w-12" /></CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          {format(new Date(), "EEEE, MMMM d, yyyy")} — here's your day at a glance.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Due Today</CardTitle>
            <CalendarClock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.tasksDueToday ?? todayTasks?.length ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">{completedToday} completed</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">High Priority</CardTitle>
            <ListTodo className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.highPriorityTasks ?? highPriorityPending}</div>
            <p className="text-xs text-muted-foreground mt-1">pending tasks</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Monthly Completion</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {summary?.monthlyCompletionRate != null ? `${summary.monthlyCompletionRate.toFixed(0)}%` : "—"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">this month</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Upcoming Events</CardTitle>
            <Calendar className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{upcomingEvents}</div>
            <p className="text-xs text-muted-foreground mt-1">today's schedule</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" /> Productivity Trend
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[280px]">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: "8px" }}
                    itemStyle={{ color: "hsl(var(--foreground))" }}
                  />
                  <Area type="monotone" dataKey="score" name="Score" stroke="#4F46E5" strokeWidth={2} fillOpacity={1} fill="url(#colorScore)" />
                  <Area type="monotone" dataKey="completed" name="Completed" stroke="#10B981" strokeWidth={2} fillOpacity={0} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-muted-foreground gap-2">
                <TrendingUp className="w-8 h-8 opacity-30" />
                <p className="text-sm">Complete tasks to see your trend.</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Category Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="flex justify-center items-center h-[280px]">
            {breakdown && breakdown.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={breakdown}
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={2}
                    dataKey="count"
                    nameKey="categoryName"
                  >
                    {breakdown.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={entry.color || COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: "8px" }}
                    itemStyle={{ color: "hsl(var(--foreground))" }}
                  />
                  <Legend
                    formatter={(value) => <span className="text-xs text-foreground">{value}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <ListTodo className="w-8 h-8 opacity-30" />
                <p className="text-sm">No categories yet.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Today's Tasks</CardTitle>
          </CardHeader>
          <CardContent>
            {(todayTasks || []).length === 0 ? (
              <div className="py-6 text-center text-muted-foreground text-sm">
                No tasks due today.
              </div>
            ) : (
              <div className="space-y-2">
                {(todayTasks || []).map((task: any) => (
                  <div key={task.id} className="flex items-center gap-3 p-2.5 bg-secondary/50 rounded-lg group">
                    <button
                      onClick={() => task.status !== "completed" && handleComplete(task.id)}
                      disabled={task.status === "completed"}
                      className="text-muted-foreground hover:text-primary transition-colors shrink-0 disabled:cursor-default"
                    >
                      {task.status === "completed"
                        ? <CheckCircle2 className="w-5 h-5 text-primary" />
                        : <Circle className="w-5 h-5" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-medium truncate ${task.status === "completed" ? "line-through text-muted-foreground" : ""}`}>
                        {task.title}
                      </p>
                      {task.categoryName && (
                        <p className="text-xs text-muted-foreground">{task.categoryName}</p>
                      )}
                    </div>
                    <Badge
                      variant={task.priority === "high" ? "destructive" : task.priority === "medium" ? "default" : "secondary"}
                      className="capitalize text-xs shrink-0"
                    >
                      {task.priority}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Today's Schedule</CardTitle>
          </CardHeader>
          <CardContent>
            {(todaySchedules || []).length === 0 ? (
              <div className="py-6 text-center text-muted-foreground text-sm">
                No events scheduled today.
              </div>
            ) : (
              <div className="space-y-2">
                {(todaySchedules || []).map((s: any) => (
                  <div
                    key={s.id}
                    className={`flex items-center gap-3 p-2.5 rounded-lg border ${s.completed ? "opacity-60 bg-muted/30 border-border/30" : "bg-primary/5 border-primary/20"}`}
                    style={s.color && !s.completed ? { borderLeftColor: s.color, borderLeftWidth: 3 } : {}}
                  >
                    {s.completed
                      ? <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />
                      : <Circle className="w-5 h-5 text-muted-foreground shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-medium truncate ${s.completed ? "line-through text-muted-foreground" : ""}`}>
                        {s.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {s.startTime}{s.endTime ? ` – ${s.endTime}` : ""}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Tasks</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {(allTasks || []).slice(0, 6).map((task: any) => (
              <div key={task.id} className="flex items-center justify-between p-3 bg-secondary/50 rounded-lg">
                <div className="min-w-0 flex-1">
                  <p className={`font-medium text-sm truncate ${task.status === "completed" ? "line-through text-muted-foreground" : ""}`}>
                    {task.title}
                  </p>
                  <p className="text-xs text-muted-foreground capitalize mt-0.5">
                    {task.priority} Priority · {task.status.replace("_", " ")}
                    {task.dueDate && ` · Due ${format(new Date(task.dueDate + "T00:00:00"), "MMM d")}`}
                  </p>
                </div>
                <Badge variant={task.status === "completed" ? "secondary" : task.status === "in_progress" ? "default" : "outline"} className="capitalize ml-3 shrink-0">
                  {task.status.replace("_", " ")}
                </Badge>
              </div>
            ))}
            {!(allTasks || []).length && (
              <p className="text-muted-foreground text-sm text-center py-4">No tasks yet.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
