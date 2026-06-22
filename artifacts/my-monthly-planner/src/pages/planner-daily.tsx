import React, { useState } from "react";
import {
  useGetTasks,
  useGetSchedules,
  useGetDailyGoals,
  useUpsertDailyGoals,
  useCreateSchedule,
  useUpdateSchedule,
  useDeleteSchedule,
  useCompleteSchedule,
  getGetDailyGoalsQueryKey,
  getGetSchedulesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format, addDays, subDays } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { ChevronLeft, ChevronRight, Clock, Target, FileText, Plus, Pencil, Trash2, CheckCircle2, Circle } from "lucide-react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "@/hooks/use-toast";

const goalsSchema = z.object({
  goals: z.string(),
  notes: z.string(),
});

const scheduleSchema = z.object({
  title: z.string().min(1, "Title is required"),
  startTime: z.string().min(1, "Start time is required"),
  endTime: z.string().optional(),
  notes: z.string().optional(),
  color: z.string().optional(),
});

type ScheduleForm = z.infer<typeof scheduleSchema>;

interface Schedule {
  id: number;
  title: string;
  date: string;
  startTime: string;
  endTime?: string | null;
  notes?: string | null;
  color?: string | null;
  completed: boolean;
}

export default function PlannerDaily() {
  const queryClient = useQueryClient();
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const dateStr = format(currentDate, "yyyy-MM-dd");

  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null);
  const [defaultHour, setDefaultHour] = useState<number>(9);

  const { data: tasks } = useGetTasks({ date: dateStr });
  const { data: schedules } = useGetSchedules({ date: dateStr });
  const { data: goalsData } = useGetDailyGoals({ date: dateStr });

  const upsertGoals = useUpsertDailyGoals();
  const createSchedule = useCreateSchedule();
  const updateSchedule = useUpdateSchedule();
  const deleteSchedule = useDeleteSchedule();
  const completeSchedule = useCompleteSchedule();

  const goalsForm = useForm<z.infer<typeof goalsSchema>>({
    resolver: zodResolver(goalsSchema),
    defaultValues: { goals: "", notes: "" },
  });

  const scheduleForm = useForm<ScheduleForm>({
    resolver: zodResolver(scheduleSchema),
    defaultValues: { title: "", startTime: "", endTime: "", notes: "", color: "#4F46E5" },
  });

  React.useEffect(() => {
    if (goalsData) {
      goalsForm.reset({ goals: goalsData.goals || "", notes: goalsData.notes || "" });
    } else {
      goalsForm.reset({ goals: "", notes: "" });
    }
  }, [goalsData]);

  const invalidateSchedules = () => {
    queryClient.invalidateQueries({ queryKey: getGetSchedulesQueryKey({ date: dateStr }) });
  };

  const onSaveGoals = (values: z.infer<typeof goalsSchema>) => {
    upsertGoals.mutate({ data: { date: dateStr, ...values } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetDailyGoalsQueryKey({ date: dateStr }) });
        toast({ title: "Focus saved", description: "Your daily focus and notes have been saved." });
      },
      onError: () => {
        toast({ title: "Save failed", description: "Could not save your focus. Please try again.", variant: "destructive" });
      }
    });
  };

  const openCreateModal = (hour: number) => {
    setEditingSchedule(null);
    setDefaultHour(hour);
    const pad = (n: number) => n.toString().padStart(2, "0");
    scheduleForm.reset({
      title: "",
      startTime: `${pad(hour)}:00`,
      endTime: `${pad(hour + 1 > 23 ? 23 : hour + 1)}:00`,
      notes: "",
      color: "#4F46E5",
    });
    setScheduleModalOpen(true);
  };

  const openEditModal = (schedule: Schedule) => {
    setEditingSchedule(schedule);
    scheduleForm.reset({
      title: schedule.title,
      startTime: schedule.startTime,
      endTime: schedule.endTime || "",
      notes: schedule.notes || "",
      color: schedule.color || "#4F46E5",
    });
    setScheduleModalOpen(true);
  };

  const onSubmitSchedule = (values: ScheduleForm) => {
    if (editingSchedule) {
      updateSchedule.mutate(
        { id: editingSchedule.id, data: { ...values, date: dateStr } },
        {
          onSuccess: () => {
            invalidateSchedules();
            setScheduleModalOpen(false);
            toast({ title: "Schedule updated" });
          },
          onError: () => toast({ title: "Update failed", variant: "destructive" }),
        }
      );
    } else {
      createSchedule.mutate(
        { data: { ...values, date: dateStr } },
        {
          onSuccess: () => {
            invalidateSchedules();
            setScheduleModalOpen(false);
            toast({ title: "Schedule created" });
          },
          onError: () => toast({ title: "Create failed", variant: "destructive" }),
        }
      );
    }
  };

  const handleDeleteSchedule = (id: number) => {
    deleteSchedule.mutate({ id }, {
      onSuccess: () => {
        invalidateSchedules();
        toast({ title: "Schedule deleted" });
      },
      onError: () => toast({ title: "Delete failed", variant: "destructive" }),
    });
  };

  const handleCompleteSchedule = (id: number, done: boolean) => {
    if (done) {
      completeSchedule.mutate({ id }, {
        onSuccess: () => {
          invalidateSchedules();
          toast({ title: "Marked complete" });
        },
      });
    } else {
      updateSchedule.mutate({ id, data: { completed: false } as any }, {
        onSuccess: () => invalidateSchedules(),
      });
    }
  };

  const hourlySlots = Array.from({ length: 16 }, (_, i) => i + 6); // 6 AM to 9 PM

  const isPending = createSchedule.isPending || updateSchedule.isPending;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={() => setCurrentDate(subDays(currentDate, 1))}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <h1 className="text-3xl font-bold tracking-tight text-center min-w-[220px]">
            {format(currentDate, "EEEE, MMMM d")}
          </h1>
          <Button variant="outline" size="icon" onClick={() => setCurrentDate(addDays(currentDate, 1))}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
        <Button onClick={() => openCreateModal(9)}>
          <Plus className="w-4 h-4 mr-2" /> Add Event
        </Button>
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
              <div className="space-y-1">
                {hourlySlots.map(hour => {
                  const pad = (n: number) => n.toString().padStart(2, "0");
                  const hourStr = `${pad(hour)}`;
                  const hourSchedules = (schedules || []).filter(
                    (s: Schedule) => s.startTime.startsWith(hourStr)
                  );

                  return (
                    <div key={hour} className="flex gap-3 group">
                      <div className="w-14 text-right text-xs text-muted-foreground font-medium pt-3 shrink-0">
                        {format(new Date().setHours(hour, 0), "h a")}
                      </div>
                      <div className="flex-1 min-h-[48px] border-b border-border/30 pb-1 pt-1 space-y-1.5">
                        {hourSchedules.map((schedule: Schedule) => (
                          <div
                            key={schedule.id}
                            className={`flex items-center gap-2 px-3 py-2 rounded-md border text-sm transition-colors ${
                              schedule.completed
                                ? "opacity-60 bg-muted/50 border-border/30"
                                : "bg-primary/10 border-primary/20"
                            }`}
                            style={schedule.color && !schedule.completed ? { borderLeftColor: schedule.color, borderLeftWidth: 3 } : {}}
                          >
                            <button
                              onClick={() => handleCompleteSchedule(schedule.id, !schedule.completed)}
                              className="text-muted-foreground hover:text-primary transition-colors shrink-0"
                            >
                              {schedule.completed
                                ? <CheckCircle2 className="w-4 h-4 text-primary" />
                                : <Circle className="w-4 h-4" />}
                            </button>
                            <div className="flex-1 min-w-0">
                              <div className={`font-medium truncate ${schedule.completed ? "line-through text-muted-foreground" : "text-foreground"}`}>
                                {schedule.title}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {schedule.startTime}{schedule.endTime ? ` – ${schedule.endTime}` : ""}
                                {schedule.notes && ` · ${schedule.notes}`}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditModal(schedule)}>
                                <Pencil className="w-3.5 h-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7 hover:text-destructive" onClick={() => handleDeleteSchedule(schedule.id)}>
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </div>
                        ))}
                        {hourSchedules.length === 0 && (
                          <button
                            onClick={() => openCreateModal(hour)}
                            className="w-full h-8 rounded border border-dashed border-border/40 hover:border-primary/40 hover:bg-primary/5 flex items-center justify-center text-xs text-muted-foreground opacity-0 group-hover:opacity-100 transition-all"
                          >
                            + Add event
                          </button>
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
              <Form {...goalsForm}>
                <form onSubmit={goalsForm.handleSubmit(onSaveGoals)} className="space-y-4">
                  <FormField control={goalsForm.control} name="goals" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Top Priorities</FormLabel>
                      <FormControl>
                        <Textarea className="min-h-[100px] resize-none" placeholder="What must get done today?" {...field} />
                      </FormControl>
                    </FormItem>
                  )} />
                  <FormField control={goalsForm.control} name="notes" render={({ field }) => (
                    <FormItem>
                      <FormLabel>End of Day Notes</FormLabel>
                      <FormControl>
                        <Textarea className="min-h-[100px] resize-none" placeholder="Reflections, wins, blockers..." {...field} />
                      </FormControl>
                    </FormItem>
                  )} />
                  <Button type="submit" className="w-full" disabled={upsertGoals.isPending}>
                    {upsertGoals.isPending ? "Saving..." : "Save Focus & Notes"}
                  </Button>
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
                <div className="space-y-2">
                  {tasks.map((task: any) => (
                    <div key={task.id} className="flex items-center gap-3 p-2 bg-secondary/50 rounded-md">
                      <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        task.priority === "high" ? "bg-destructive" :
                        task.priority === "medium" ? "bg-primary" : "bg-muted-foreground"
                      }`} />
                      <div className="flex-1 min-w-0">
                        <div className={`text-sm font-medium truncate ${task.status === "completed" ? "line-through text-muted-foreground" : ""}`}>
                          {task.title}
                        </div>
                      </div>
                      <Badge
                        variant={task.status === "completed" ? "secondary" : task.status === "in_progress" ? "default" : "outline"}
                        className="text-xs capitalize shrink-0"
                      >
                        {task.status.replace("_", " ")}
                      </Badge>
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

      <Dialog open={scheduleModalOpen} onOpenChange={setScheduleModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingSchedule ? "Edit Event" : "Add Event"}</DialogTitle>
          </DialogHeader>
          <Form {...scheduleForm}>
            <form onSubmit={scheduleForm.handleSubmit(onSubmitSchedule)} className="space-y-4">
              <FormField control={scheduleForm.control} name="title" render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl><Input placeholder="Event title" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="grid grid-cols-2 gap-4">
                <FormField control={scheduleForm.control} name="startTime" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Start Time</FormLabel>
                    <FormControl><Input type="time" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={scheduleForm.control} name="endTime" render={({ field }) => (
                  <FormItem>
                    <FormLabel>End Time</FormLabel>
                    <FormControl><Input type="time" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <FormField control={scheduleForm.control} name="notes" render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes <span className="text-muted-foreground">(optional)</span></FormLabel>
                  <FormControl>
                    <Textarea placeholder="Any notes or details..." className="resize-none" rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={scheduleForm.control} name="color" render={({ field }) => (
                <FormItem>
                  <FormLabel>Color</FormLabel>
                  <div className="flex items-center gap-3">
                    <FormControl>
                      <input type="color" className="h-9 w-16 rounded border cursor-pointer" {...field} value={field.value || "#4F46E5"} />
                    </FormControl>
                    <div className="flex gap-2">
                      {["#4F46E5", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899"].map(c => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => scheduleForm.setValue("color", c)}
                          className="w-6 h-6 rounded-full border-2 transition-transform hover:scale-110"
                          style={{ backgroundColor: c, borderColor: field.value === c ? "#000" : "transparent" }}
                        />
                      ))}
                    </div>
                  </div>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="flex gap-3 pt-2">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setScheduleModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={isPending}>
                  {isPending ? "Saving..." : editingSchedule ? "Update Event" : "Create Event"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
