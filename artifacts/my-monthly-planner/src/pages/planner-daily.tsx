import React, { useState } from "react";
import { useGetTasks, useGetSchedules, useGetDailyGoals, useUpsertDailyGoals, getGetDailyGoalsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format, addDays, subDays } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { ChevronLeft, ChevronRight, Clock, Target, FileText } from "lucide-react";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

const goalsSchema = z.object({
  goals: z.string(),
  notes: z.string(),
});

export default function PlannerDaily() {
  const queryClient = useQueryClient();
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const dateStr = format(currentDate, "yyyy-MM-dd");

  const { data: tasks } = useGetTasks({ date: dateStr });
  const { data: schedules } = useGetSchedules({ date: dateStr });
  const { data: goalsData } = useGetDailyGoals({ date: dateStr });

  const upsertGoals = useUpsertDailyGoals();

  const form = useForm<z.infer<typeof goalsSchema>>({
    resolver: zodResolver(goalsSchema),
    defaultValues: { goals: "", notes: "" },
  });

  React.useEffect(() => {
    if (goalsData) {
      form.reset({ goals: goalsData.goals || "", notes: goalsData.notes || "" });
    } else {
      form.reset({ goals: "", notes: "" });
    }
  }, [goalsData, form]);

  const onSaveGoals = (values: z.infer<typeof goalsSchema>) => {
    upsertGoals.mutate({ data: { date: dateStr, ...values } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetDailyGoalsQueryKey({ date: dateStr }) });
      }
    });
  };

  const hourlySlots = Array.from({ length: 15 }, (_, i) => i + 7); // 7 AM to 9 PM

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={() => setCurrentDate(subDays(currentDate, 1))}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <h1 className="text-3xl font-bold tracking-tight text-center min-w-[200px]">
            {format(currentDate, "EEEE, MMMM d")}
          </h1>
          <Button variant="outline" size="icon" onClick={() => setCurrentDate(addDays(currentDate, 1))}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-primary" /> Daily Schedule
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {hourlySlots.map(hour => {
                  const hourStr = `${hour.toString().padStart(2, '0')}:00`;
                  const hourSchedules = schedules?.filter(s => s.startTime.startsWith(`${hour.toString().padStart(2, '0')}`));
                  
                  return (
                    <div key={hour} className="flex gap-4 border-b border-border/50 pb-4 last:border-0 last:pb-0">
                      <div className="w-16 text-right text-sm text-muted-foreground font-medium pt-1">
                        {format(new Date().setHours(hour, 0), "h a")}
                      </div>
                      <div className="flex-1 space-y-2">
                        {hourSchedules?.map(schedule => (
                          <div key={schedule.id} className="p-2 rounded bg-primary/10 border border-primary/20 text-sm">
                            <div className="font-medium text-primary">{schedule.title}</div>
                            {schedule.notes && <div className="text-xs text-muted-foreground mt-1">{schedule.notes}</div>}
                          </div>
                        ))}
                        {(!hourSchedules || hourSchedules.length === 0) && (
                          <div className="h-8 rounded border border-dashed border-border/50 bg-secondary/10 flex items-center justify-center text-xs text-muted-foreground">
                            + Add schedule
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

        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Target className="w-5 h-5 text-primary" /> Daily Focus
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSaveGoals)} className="space-y-4">
                  <FormField control={form.control} name="goals" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Top Priorities</FormLabel>
                      <FormControl><Textarea className="min-h-[100px]" placeholder="What must get done today?" {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="notes" render={({ field }) => (
                    <FormItem>
                      <FormLabel>End of Day Notes</FormLabel>
                      <FormControl><Textarea className="min-h-[100px]" placeholder="Reflections..." {...field} /></FormControl>
                    </FormItem>
                  )} />
                  <Button type="submit" className="w-full" disabled={upsertGoals.isPending}>Save Focus & Notes</Button>
                </form>
              </Form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary" /> Tasks Due Today
              </CardTitle>
            </CardHeader>
            <CardContent>
              {tasks && tasks.length > 0 ? (
                <div className="space-y-3">
                  {tasks.map(task => (
                    <div key={task.id} className="flex items-center gap-3 p-2 bg-secondary/50 rounded-md">
                      <div className={`w-3 h-3 rounded-full ${task.priority === 'high' ? 'bg-destructive' : task.priority === 'medium' ? 'bg-primary' : 'bg-muted'}`} />
                      <div className="flex-1 truncate text-sm font-medium">{task.title}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 text-sm text-muted-foreground">
                  No tasks due today.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
