import React, { useState } from "react";
import { useGetTasks, useGetSchedules, Task, Schedule } from "@workspace/api-client-react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChevronLeft, ChevronRight, CheckCircle2 } from "lucide-react";
import { Link } from "wouter";

export default function PlannerMonthly() {
  const [currentDate, setCurrentDate] = useState(new Date());
  
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  
  // We need to fetch data for the whole month
  const { data: tasks } = useGetTasks({ month: monthStart.getMonth() + 1, year: monthStart.getFullYear() });
  const { data: schedules } = useGetSchedules({ month: monthStart.getMonth() + 1, year: monthStart.getFullYear() });

  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
  
  // Padding for start of month (0 = Sunday, 1 = Monday...)
  const startPadding = Array.from({ length: monthStart.getDay() }, (_, i) => i);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-tight">Monthly Planner</h1>
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={() => setCurrentDate(subMonths(currentDate, 1))}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-xl font-medium min-w-[150px] text-center">
            {format(currentDate, "MMMM yyyy")}
          </span>
          <Button variant="outline" size="icon" onClick={() => setCurrentDate(addMonths(currentDate, 1))}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="grid grid-cols-7 border-b border-border/50">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
              <div key={day} className="p-4 text-center text-sm font-medium text-muted-foreground border-r border-border/50 last:border-0">
                {day}
              </div>
            ))}
          </div>
          
          <div className="grid grid-cols-7 auto-rows-fr">
            {startPadding.map(pad => (
              <div key={`pad-${pad}`} className="min-h-[120px] p-2 border-r border-b border-border/50 bg-secondary/10" />
            ))}
            
            {days.map(day => {
              const dayTasks = tasks?.filter(t => t.dueDate && isSameDay(new Date(t.dueDate), day)) || [];
              const daySchedules = schedules?.filter(s => isSameDay(new Date(s.date), day)) || [];
              const isToday = isSameDay(day, new Date());
              
              return (
                <div key={day.toISOString()} className={`min-h-[120px] p-2 border-r border-b border-border/50 transition-colors hover:bg-secondary/20 relative group`}>
                  <div className={`text-sm font-medium w-8 h-8 flex items-center justify-center rounded-full mb-1 ${isToday ? 'bg-primary text-primary-foreground' : 'text-foreground'}`}>
                    {format(day, "d")}
                  </div>
                  
                  <div className="space-y-1 mt-2">
                    {daySchedules.slice(0, 2).map(s => (
                      <div key={s.id} className="text-xs p-1 rounded bg-primary/10 text-primary font-medium truncate">
                        {s.startTime} - {s.title}
                      </div>
                    ))}
                    {dayTasks.slice(0, 3).map(t => (
                      <div key={t.id} className="flex items-center gap-1 text-xs truncate">
                        <CheckCircle2 className={`w-3 h-3 flex-shrink-0 ${t.status === 'completed' ? 'text-primary' : 'text-muted-foreground'}`} />
                        <span className={t.status === 'completed' ? 'line-through text-muted-foreground' : ''}>{t.title}</span>
                      </div>
                    ))}
                    {(dayTasks.length > 3 || daySchedules.length > 2) && (
                      <div className="text-xs text-muted-foreground font-medium pl-1">
                        + {dayTasks.length + daySchedules.length - 5} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
