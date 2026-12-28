import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const recipes = sqliteTable("recipes", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  category: text("category").notNull(),
  prepTime: integer("prep_time").notNull(),
  servings: integer("servings").notNull(),
  image: text("image").notNull().default(""),
  ingredients: text("ingredients").notNull(),
  steps: text("steps").notNull(),
  notes: text("notes").notNull().default(""),
  source: text("source").notNull().default(""),
  favorite: integer("favorite", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});
