import { pgTable, serial, integer, text, boolean, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const categoryEnum = pgEnum("exercise_category", [
  "chest", "back", "shoulders", "arms", "legs", "core", "cardio", "fullbody", "other"
]);

export const equipmentEnum = pgEnum("exercise_equipment", [
  "barbell", "dumbbell", "machine", "cable", "bodyweight", "kettlebell", "bands", "other"
]);

export const exercisesTable = pgTable("exercises", {
  id: integer("id").primaryKey(),
  name: text("name").notNull(),
  category: categoryEnum("category").notNull(),
  muscleGroups: text("muscle_groups").array().notNull().default([]),
  equipment: equipmentEnum("equipment").notNull(),
  description: text("description"),
  instructions: text("instructions"),
  isCustom: boolean("is_custom").notNull().default(false),
  swapGroupId: integer("swap_group_id"),
});

export const insertExerciseSchema = createInsertSchema(exercisesTable).omit({});
export type InsertExercise = z.infer<typeof insertExerciseSchema>;
export type Exercise = typeof exercisesTable.$inferSelect;
