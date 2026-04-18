import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { workoutsTable, workoutSetsTable, exercisesTable } from "@workspace/db/schema";
import { eq, desc, sql, gte, and, isNotNull } from "drizzle-orm";

const router: IRouter = Router();

function startOfDay(d: Date) {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
}

function startOfWeek(d: Date) {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  r.setDate(r.getDate() - r.getDay());
  return r;
}

router.get("/statistics/overview", async (_req, res) => {
  try {
    const allWorkouts = await db.select().from(workoutsTable).orderBy(workoutsTable.startedAt);
    const allSets = await db.select().from(workoutSetsTable);

    const totalWorkouts = allWorkouts.length;
    const totalSets = allSets.length;
    const totalVolume = allSets.reduce((s, r) => s + (parseFloat(r.weight ?? "0") * (r.reps ?? 0)), 0);
    const totalDurationMinutes = allWorkouts.reduce((s, w) => {
      if (w.completedAt && w.startedAt) {
        return s + Math.round((new Date(w.completedAt).getTime() - new Date(w.startedAt).getTime()) / 60000);
      }
      return s;
    }, 0);

    const now = new Date();
    const startOfThisWeek = startOfWeek(now);
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const workoutsThisWeek = allWorkouts.filter(w => new Date(w.startedAt) >= startOfThisWeek).length;
    const workoutsThisMonth = allWorkouts.filter(w => new Date(w.startedAt) >= startOfThisMonth).length;

    // Calculate streak
    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;
    const workoutDays = new Set(
      allWorkouts.map(w => startOfDay(new Date(w.startedAt)).toDateString())
    );

    let checkDate = new Date();
    while (workoutDays.has(startOfDay(checkDate).toDateString())) {
      currentStreak++;
      checkDate.setDate(checkDate.getDate() - 1);
    }

    let streakDate = new Date(allWorkouts[0]?.startedAt ?? now);
    const endDate = new Date();
    tempStreak = 0;
    while (streakDate <= endDate) {
      if (workoutDays.has(startOfDay(streakDate).toDateString())) {
        tempStreak++;
        longestStreak = Math.max(longestStreak, tempStreak);
      } else {
        tempStreak = 0;
      }
      streakDate.setDate(streakDate.getDate() + 1);
    }

    const avgDuration = totalWorkouts > 0
      ? allWorkouts.reduce((s, w) => {
        if (w.completedAt && w.startedAt) {
          return s + (new Date(w.completedAt).getTime() - new Date(w.startedAt).getTime()) / 60000;
        }
        return s;
      }, 0) / totalWorkouts
      : 0;

    // Weekly volume history (last 12 weeks)
    const weeklyVolumeHistory = [];
    for (let i = 11; i >= 0; i--) {
      const weekStart = new Date(startOfThisWeek);
      weekStart.setDate(weekStart.getDate() - i * 7);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 7);

      const weekWorkouts = allWorkouts.filter(w => {
        const d = new Date(w.startedAt);
        return d >= weekStart && d < weekEnd;
      });

      const weekSets = allSets.filter(s => {
        const w = allWorkouts.find(w => w.id === s.workoutId);
        if (!w) return false;
        const d = new Date(w.startedAt);
        return d >= weekStart && d < weekEnd;
      });

      weeklyVolumeHistory.push({
        weekStart: weekStart.toISOString(),
        totalVolume: weekSets.reduce((s, r) => s + (parseFloat(r.weight ?? "0") * (r.reps ?? 0)), 0),
        workoutCount: weekWorkouts.length,
      });
    }

    // Most trained muscle
    const muscleCounts: Record<string, number> = {};
    for (const s of allSets) {
      const exercise = await db.select({ muscleGroups: exercisesTable.muscleGroups })
        .from(exercisesTable).where(eq(exercisesTable.id, s.exerciseId)).limit(1);
      for (const m of (exercise[0]?.muscleGroups ?? [])) {
        muscleCounts[m] = (muscleCounts[m] ?? 0) + 1;
      }
    }
    const mostTrainedMuscle = Object.keys(muscleCounts).length > 0
      ? Object.entries(muscleCounts).sort((a, b) => b[1] - a[1])[0][0]
      : null;

    res.json({
      totalWorkouts,
      totalSets,
      totalVolume,
      totalDurationMinutes,
      currentStreak,
      longestStreak,
      workoutsThisWeek,
      workoutsThisMonth,
      mostTrainedMuscle,
      averageWorkoutDurationMinutes: avgDuration,
      weeklyVolumeHistory,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/statistics/exercise/:exerciseId", async (req, res) => {
  try {
    const exerciseId = parseInt(req.params.exerciseId);
    const period = (req.query.period as string) ?? "month";

    const [exercise] = await db.select().from(exercisesTable).where(eq(exercisesTable.id, exerciseId));
    if (!exercise) return res.status(404).json({ error: "Exercise not found" });

    const now = new Date();
    let since = new Date(0);
    if (period === "week") since = new Date(now.getTime() - 7 * 86400000);
    else if (period === "month") since = new Date(now.getTime() - 30 * 86400000);
    else if (period === "3months") since = new Date(now.getTime() - 90 * 86400000);
    else if (period === "year") since = new Date(now.getTime() - 365 * 86400000);

    const sets = await db.select({
      set: workoutSetsTable,
      startedAt: workoutsTable.startedAt,
    })
      .from(workoutSetsTable)
      .leftJoin(workoutsTable, eq(workoutSetsTable.workoutId, workoutsTable.id))
      .where(and(
        eq(workoutSetsTable.exerciseId, exerciseId),
        gte(workoutsTable.startedAt, since)
      ));

    const allSetsForPR = await db.select({
      set: workoutSetsTable,
      startedAt: workoutsTable.startedAt,
    })
      .from(workoutSetsTable)
      .leftJoin(workoutsTable, eq(workoutSetsTable.workoutId, workoutsTable.id))
      .where(eq(workoutSetsTable.exerciseId, exerciseId))
      .orderBy(desc(workoutSetsTable.weight));

    let personalRecord: number | null = null;
    let personalRecordDate: string | null = null;
    if (allSetsForPR.length > 0 && allSetsForPR[0].set.weight !== null) {
      personalRecord = parseFloat(allSetsForPR[0].set.weight as any);
      personalRecordDate = allSetsForPR[0].startedAt?.toISOString() ?? null;
    }

    const totalSets = sets.length;
    const totalVolume = sets.reduce((s, r) => s + (parseFloat(r.set.weight ?? "0") * (r.set.reps ?? 0)), 0);

    const setsWithWeight = sets.filter(r => r.set.weight !== null);
    const averageWeight = setsWithWeight.length > 0
      ? setsWithWeight.reduce((s, r) => s + parseFloat(r.set.weight as any), 0) / setsWithWeight.length
      : null;

    const setsWithReps = sets.filter(r => r.set.reps !== null);
    const averageReps = setsWithReps.length > 0
      ? setsWithReps.reduce((s, r) => s + (r.set.reps ?? 0), 0) / setsWithReps.length
      : null;

    // Group by workout date for progress history
    const byDate: Record<string, { maxWeight: number | null; totalVolume: number; sets: number }> = {};
    for (const r of sets) {
      const dateKey = r.startedAt?.toISOString().split("T")[0] ?? "unknown";
      if (!byDate[dateKey]) byDate[dateKey] = { maxWeight: null, totalVolume: 0, sets: 0 };
      const w = r.set.weight !== null ? parseFloat(r.set.weight as any) : null;
      if (w !== null && (byDate[dateKey].maxWeight === null || w > byDate[dateKey].maxWeight!)) {
        byDate[dateKey].maxWeight = w;
      }
      byDate[dateKey].totalVolume += (parseFloat(r.set.weight ?? "0") * (r.set.reps ?? 0));
      byDate[dateKey].sets++;
    }

    const progressHistory = Object.entries(byDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, data]) => ({
        date: new Date(date).toISOString(),
        maxWeight: data.maxWeight,
        totalVolume: data.totalVolume,
        sets: data.sets,
      }));

    res.json({
      exerciseId,
      exerciseName: exercise.name,
      personalRecord,
      personalRecordDate,
      totalSets,
      totalVolume,
      averageWeight,
      averageReps,
      progressHistory,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/statistics/personal-records", async (_req, res) => {
  try {
    const exercises = await db.select().from(exercisesTable);
    const records = [];

    for (const exercise of exercises) {
      const topSets = await db.select({
        set: workoutSetsTable,
        startedAt: workoutsTable.startedAt,
      })
        .from(workoutSetsTable)
        .leftJoin(workoutsTable, eq(workoutSetsTable.workoutId, workoutsTable.id))
        .where(and(
          eq(workoutSetsTable.exerciseId, exercise.id),
          isNotNull(workoutSetsTable.weight)
        ))
        .orderBy(desc(workoutSetsTable.weight))
        .limit(1);

      if (topSets.length > 0 && topSets[0].set.weight !== null) {
        records.push({
          exerciseId: exercise.id,
          exerciseName: exercise.name,
          category: exercise.category,
          weight: parseFloat(topSets[0].set.weight as any),
          reps: topSets[0].set.reps,
          date: topSets[0].startedAt?.toISOString() ?? new Date().toISOString(),
          workoutId: topSets[0].set.workoutId,
        });
      }
    }

    res.json(records);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
