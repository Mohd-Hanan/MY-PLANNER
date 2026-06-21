import React, { useState } from "react";
import { useGetDailyReport } from "@workspace/api-client-react";
import { format, subDays, addDays } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronLeft, ChevronRight, BarChart3, CheckSquare, Target, CalendarClock } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

export default function ReportDaily() {
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const dateStr = format(currentDate, "yyyy-MM-dd");

  const { data: report, isLoading } = useGetDailyReport({ date: dateStr });

  const pieData = report ? [
    { name: 'Completed', value: report.tasksCompleted, color: 'hsl(var(--primary))' },
    { name: 'In Progress', value: report.tasksInProgress, color: 'hsl(var(--chart-2))' },
    { name: 'Pending', value: report.tasksPending, color: 'hsl(var(--muted-foreground))' },
  ].filter(d => d.value > 0) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Daily Report</h1>
          <p className="text-muted-foreground mt-1">Analyze your daily productivity.</p>
        </div>
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={() => setCurrentDate(subDays(currentDate, 1))}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-lg font-medium min-w-[150px] text-center">
            {format(currentDate, "MMMM d, yyyy")}
          </span>
          <Button variant="outline" size="icon" onClick={() => setCurrentDate(addDays(currentDate, 1))}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-muted-foreground">Loading report...</div>
      ) : report ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Productivity Score</CardTitle>
                <Target className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{report.productivityScore.toFixed(0)}</div>
                <Progress value={report.productivityScore} className="mt-3" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Tasks Completed</CardTitle>
                <CheckSquare className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{report.tasksCompleted} <span className="text-lg text-muted-foreground font-normal">/ {report.tasksCompleted + report.tasksInProgress + report.tasksPending}</span></div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Completion Rate</CardTitle>
                <BarChart3 className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{report.completionPercentage.toFixed(0)}%</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Events Attended</CardTitle>
                <CalendarClock className="h-4 w-4 text-orange-500" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{report.completedEvents} <span className="text-lg text-muted-foreground font-normal">/ {report.scheduledEvents}</span></div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Task Status Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="flex justify-center items-center h-[300px]">
                {pieData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                        itemStyle={{ color: 'hsl(var(--foreground))' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-muted-foreground">No task data available.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : (
        <div className="py-12 text-center border rounded-lg border-dashed bg-secondary/20">
          <BarChart3 className="mx-auto h-12 w-12 text-muted-foreground mb-4 opacity-50" />
          <h3 className="text-lg font-medium">No data available</h3>
          <p className="text-sm text-muted-foreground mt-1">Add tasks and schedules to generate a report.</p>
        </div>
      )}
    </div>
  );
}
