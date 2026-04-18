import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { workoutsTable, workoutSetsTable, exercisesTable, workoutPlansTable } from "@workspace/db/schema";
import { eq, desc, sql, and } from "drizzle-orm";
import {
  CreateWorkoutBody,
  UpdateWorkoutBody,
  AddSetBody,
  UpdateSetBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

function calcVolume(sets: any[]) {
  return sets.reduce((sum, s) => {
    const w = parseFloat(s.weight ?? "0");
    const r = s.reps ?? 0;
    return sum + w * r;
  }, 0);
}

router.get("/workouts", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string ?? "20") || 20;
    const offset = parseInt(req.query.offset as string ?? "0") || 0;

    const workouts = await db.select().from(workoutsTable)
      .orderBy(desc(workoutsTable.startedAt))
      .limit(limit)
      .offset(offset);

    const result = await Promise.all(workouts.map(async (w) => {
      const sets = await db.select().from(workoutSetsTable)
        .where(eq(workoutSetsTable.workoutId, w.id));

      const exerciseIds = [...new Set(sets.map(s => s.exerciseId))];
      let planName: string | null = null;
      if (w.planId) {
        const [plan] = await db.select({ name: workoutPlansTable.name })
          .from(workoutPlansTable).where(eq(workoutPlansTable.id, w.planId));
        planName = plan?.name ?? null;
      }

      const dur = w.completedAt && w.startedAt
        ? Math.round((new Date(w.completedAt).getTime() - new Date(w.startedAt).getTime()) / 60000)
        : null;

      return {
        ...w,
        planName,
        totalVolume: calcVolume(sets),
        totalSets: sets.length,
        exerciseCount: exerciseIds.length,
        durationMinutes: dur,
      };
    }));

    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get("/workouts/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [workout] = await db.select().from(workoutsTable).where(eq(workoutsTable.id, id));
    if (!workout) return res.status(404).json({ error: "Workout not found" });

    const rawSets = await db.select({
      set: workoutSetsTable,
      exerciseName: exercisesTable.name,
    })
      .from(workoutSetsTable)
      .leftJoin(exercisesTable, eq(workoutSetsTable.exerciseId, exercisesTable.id))
      .where(eq(workoutSetsTable.workoutId, id))
      .orderBy(workoutSetsTable.exerciseId, workoutSetsTable.setNumber);

    const sets = rawSets.map(r => ({
      ...r.set,
      exerciseName: r.exerciseName ?? "Unknown",
      weight: r.set.weight !== null ? parseFloat(r.set.weight as any) : null,
    }));

    let planName: string | null = null;
    if (workout.planId) {
      const [plan] = await db.select({ name: workoutPlansTable.name })
        .from(workoutPlansTable).where(eq(workoutPlansTable.id, workout.planId));
      planName = plan?.name ?? null;
    }

    const dur = workout.completedAt && workout.startedAt
      ? Math.round((new Date(workout.completedAt).getTime() - new Date(workout.startedAt).getTime()) / 60000)
      : null;

    res.json({
      ...workout,
      planName,
      sets,
      totalVolume: calcVolume(sets),
      totalSets: sets.length,
      durationMinutes: dur,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post("/workouts", async (req, res) => {
  try {
    const body = CreateWorkoutBody.parse(req.body);
    const [workout] = await db.insert(workoutsTable).values({
      name: body.name,
      notes: body.notes ?? null,
      planId: body.planId ?? null,
      startedAt: body.startedAt ? new Date(body.startedAt) : new Date(),
    }).returning();
    res.status(201).json({ ...workout, sets: [], totalVolume: 0, totalSets: 0, durationMinutes: null });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.put("/workouts/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = UpdateWorkoutBody.parse(req.body);
    const updateData: any = {};
    if (body.name !== undefined) updateData.name = body.name;
    if (body.notes !== undefined) updateData.notes = body.notes;
    if (body.completedAt !== undefined) updateData.completedAt = body.completedAt ? new Date(body.completedAt) : null;

    const [updated] = await db.update(workoutsTable)
      .set(updateData)
      .where(eq(workoutsTable.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: "Not found" });

    const rawSets = await db.select({
      set: workoutSetsTable,
      exerciseName: exercisesTable.name,
    })
      .from(workoutSetsTable)
      .leftJoin(exercisesTable, eq(workoutSetsTable.exerciseId, exercisesTable.id))
      .where(eq(workoutSetsTable.workoutId, id));

    const sets = rawSets.map(r => ({
      ...r.set,
      exerciseName: r.exerciseName ?? "Unknown",
      weight: r.set.weight !== null ? parseFloat(r.set.weight as any) : null,
    }));

    const dur = updated.completedAt && updated.startedAt
      ? Math.round((new Date(updated.completedAt).getTime() - new Date(updated.startedAt).getTime()) / 60000)
      : null;

    res.json({ ...updated, sets, totalVolume: calcVolume(sets), totalSets: sets.length, durationMinutes: dur });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete("/workouts/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(workoutSetsTable).where(eq(workoutSetsTable.workoutId, id));
    await db.delete(workoutsTable).where(eq(workoutsTable.id, id));
    res.status(204).send();
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post("/workouts/:id/sets", async (req, res) => {
  try {
    const workoutId = parseInt(req.params.id);
    const body = AddSetBody.parse(req.body);

    const [exercise] = await db.select({ name: exercisesTable.name })
      .from(exercisesTable).where(eq(exercisesTable.id, body.exerciseId));

    const [set] = await db.insert(workoutSetsTable).values({
      workoutId,
      exerciseId: body.exerciseId,
      setNumber: body.setNumber,
      reps: body.reps ?? null,
      weight: body.weight !== undefined && body.weight !== null ? String(body.weight) : null,
      durationSeconds: body.durationSeconds ?? null,
      notes: body.notes ?? null,
      isWarmup: body.isWarmup ?? false,
      completedAt: body.completedAt ? new Date(body.completedAt) : null,
    }).returning();

    res.status(201).json({
      ...set,
      exerciseName: exercise?.name ?? "Unknown",
      weight: set.weight !== null ? parseFloat(set.weight as any) : null,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.put("/workouts/:id/sets/:setId", async (req, res) => {
  try {
    const setId = parseInt(req.params.setId);
    const body = UpdateSetBody.parse(req.body);
    const updateData: any = {};
    if (body.reps !== undefined) updateData.reps = body.reps;
    if (body.weight !== undefined) updateData.weight = body.weight !== null ? String(body.weight) : null;
    if (body.durationSeconds !== undefined) updateData.durationSeconds = body.durationSeconds;
    if (body.notes !== undefined) updateData.notes = body.notes;
    if (body.isWarmup !== undefined) updateData.isWarmup = body.isWarmup;
    if (body.completedAt !== undefined) updateData.completedAt = body.completedAt ? new Date(body.completedAt) : null;

    const [updated] = await db.update(workoutSetsTable).set(updateData)
      .where(eq(workoutSetsTable.id, setId)).returning();
    if (!updated) return res.status(404).json({ error: "Set not found" });

    const [exercise] = await db.select({ name: exercisesTable.name })
      .from(exercisesTable).where(eq(exercisesTable.id, updated.exerciseId));

    res.json({
      ...updated,
      exerciseName: exercise?.name ?? "Unknown",
      weight: updated.weight !== null ? parseFloat(updated.weight as any) : null,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete("/workouts/:id/sets/:setId", async (req, res) => {
  try {
    const setId = parseInt(req.params.setId);
    await db.delete(workoutSetsTable).where(eq(workoutSetsTable.id, setId));
    res.status(204).send();
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
