import { pgTable, text, serial, timestamp, integer, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const dailyGoalsTable = pgTable("daily_goals", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  date: date("date", { mode: "string" }).notNull(),
  goals: text("goals").notNull().default(""),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertDailyGoalsSchema = createInsertSchema(dailyGoalsTable).omit({ id: true, createdAt: true });
export type InsertDailyGoals = z.infer<typeof insertDailyGoalsSchema>;
export type DailyGoals = typeof dailyGoalsTable.$inferSelect;
