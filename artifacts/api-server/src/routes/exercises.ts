import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { exercisesTable } from "@workspace/db/schema";
import { eq, ilike, arrayContains, and, or } from "drizzle-orm";
import { CreateExerciseBody, ListExercisesQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/exercises", async (req, res) => {
  try {
    const query = ListExercisesQueryParams.parse(req.query);
    let conditions: any[] = [];

    if (query.category) {
      conditions.push(eq(exercisesTable.category, query.category as any));
    }
    if (query.equipment) {
      conditions.push(eq(exercisesTable.equipment, query.equipment as any));
    }
    if (query.muscleGroup) {
      conditions.push(arrayContains(exercisesTable.muscleGroups, [query.muscleGroup]));
    }
    if (query.search) {
      conditions.push(ilike(exercisesTable.name, `%${query.search}%`));
    }
    if (query.swapGroupId) {
      conditions.push(eq(exercisesTable.swapGroupId, query.swapGroupId));
    }

    const exercises = conditions.length > 0
      ? await db.select().from(exercisesTable).where(and(...conditions)).orderBy(exercisesTable.name)
      : await db.select().from(exercisesTable).orderBy(exercisesTable.name);

    res.json(exercises);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get("/exercises/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [exercise] = await db.select().from(exercisesTable).where(eq(exercisesTable.id, id));
    if (!exercise) return res.status(404).json({ error: "Exercise not found" });
    res.json(exercise);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post("/exercises", async (req, res) => {
  try {
    const body = CreateExerciseBody.parse(req.body);
    const [exercise] = await db.insert(exercisesTable).values({
      ...body,
      isCustom: true,
    }).returning();
    res.status(201).json(exercise);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
