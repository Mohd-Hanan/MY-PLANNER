import React, { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Search as SearchIcon, CheckSquare, Clock } from "lucide-react";
import { useSearch } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function Search() {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 500);
    return () => clearTimeout(timer);
  }, [query]);

  const { data: results, isLoading } = useSearch({ q: debouncedQuery }, {
    query: { enabled: debouncedQuery.length > 0 }
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Search</h1>
        <p className="text-muted-foreground mt-1">Find tasks, schedules, and notes.</p>
      </div>
      
      <div className="relative max-w-2xl">
        <SearchIcon className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
        <Input 
          className="pl-10 h-12 text-lg" 
          placeholder="Search everything..." 
          value={query}
          onChange={e => setQuery(e.target.value)}
          autoFocus
        />
      </div>

      <div className="mt-8">
        {debouncedQuery.length === 0 ? (
          <div className="py-12 text-center border rounded-lg border-dashed bg-secondary/20">
            <SearchIcon className="mx-auto h-12 w-12 text-muted-foreground mb-4 opacity-50" />
            <h3 className="text-lg font-medium">Type to start searching</h3>
          </div>
        ) : isLoading ? (
          <div className="py-12 text-center text-muted-foreground">Searching...</div>
        ) : results ? (
          <div className="space-y-8">
            <p className="text-sm font-medium text-muted-foreground">Found {results.total} results for "{debouncedQuery}"</p>
            
            {results.tasks && results.tasks.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <CheckSquare className="w-5 h-5 text-primary" /> Tasks
                </h3>
                <div className="grid gap-3">
                  {results.tasks.map(task => (
                    <Card key={`task-${task.id}`}>
                      <CardContent className="p-4">
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="font-medium text-foreground">{task.title}</h4>
                            {task.description && <p className="text-sm text-muted-foreground mt-1">{task.description}</p>}
                          </div>
                          <Badge variant="outline" className="capitalize">{task.status.replace('_', ' ')}</Badge>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {results.schedules && results.schedules.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <Clock className="w-5 h-5 text-orange-500" /> Schedules
                </h3>
                <div className="grid gap-3">
                  {results.schedules.map(schedule => (
                    <Card key={`schedule-${schedule.id}`}>
                      <CardContent className="p-4">
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="font-medium text-foreground">{schedule.title}</h4>
                            <p className="text-sm text-muted-foreground mt-1">{schedule.date} at {schedule.startTime}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {results.total === 0 && (
              <div className="py-12 text-center text-muted-foreground">
                No results found.
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
