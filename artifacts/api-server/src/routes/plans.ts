import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { workoutPlansTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { CreateWorkoutPlanBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/workout-plans", async (_req, res) => {
  try {
    const plans = await db.select().from(workoutPlansTable).orderBy(workoutPlansTable.createdAt);
    res.json(plans);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post("/workout-plans", async (req, res) => {
  try {
    const body = CreateWorkoutPlanBody.parse(req.body);
    if (body.isActive) {
      await db.update(workoutPlansTable).set({ isActive: false });
    }
    const [plan] = await db.insert(workoutPlansTable).values({
      name: body.name,
      description: body.description ?? null,
      weeks: body.weeks,
      currentWeek: 1,
      isActive: body.isActive ?? false,
      days: body.days as any,
    }).returning();
    res.status(201).json(plan);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get("/workout-plans/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [plan] = await db.select().from(workoutPlansTable).where(eq(workoutPlansTable.id, id));
    if (!plan) return res.status(404).json({ error: "Plan not found" });
    res.json(plan);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.put("/workout-plans/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = CreateWorkoutPlanBody.parse(req.body);
    if (body.isActive) {
      await db.update(workoutPlansTable).set({ isActive: false });
    }
    const [updated] = await db.update(workoutPlansTable).set({
      name: body.name,
      description: body.description ?? null,
      weeks: body.weeks,
      isActive: body.isActive ?? false,
      days: body.days as any,
    }).where(eq(workoutPlansTable.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Plan not found" });
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete("/workout-plans/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(workoutPlansTable).where(eq(workoutPlansTable.id, id));
    res.status(204).send();
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
