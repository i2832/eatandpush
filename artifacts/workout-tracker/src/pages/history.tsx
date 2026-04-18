import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft, ChevronRight, Trash2, Clock, Dumbbell,
  TrendingUp, BarChart2, LayoutList, CalendarDays, X, Flame, Check,
  BarChart3, Download
} from "lucide-react";
import { Button, Card, Badge } from "@/components/ui";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import {
  useListWorkouts, useGetWorkout, useDeleteWorkout,
  useGetStatisticsOverview, useCreateWorkoutPlan
} from "@workspace/api-client-react";
import {
  BarChart, Bar, XAxis, Tooltip as RechartsTooltip, ResponsiveContainer
} from "recharts";
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval, getDay,
  isSameDay, addMonths, subMonths, isSameMonth, isToday, parseISO
} from "date-fns";
import { ru } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

const DOW = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function History() {
  const { data: workouts, isLoading } = useListWorkouts({ limit: 200 });
  const deleteMutation = useDeleteWorkout();
  const queryClient = useQueryClient();

  const [view, setView] = useState<"calendar" | "list" | "stats">("calendar");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [month, setMonth] = useState(new Date());

  const handleDelete = async (id: number) => {
    if (!confirm("Удалить эту тренировку?")) return;
    await deleteMutation.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: ["/workouts"] });
    if (selectedId === id) setSelectedId(null);
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">История</h1>
        <div className="flex gap-1 bg-secondary/60 p-1 rounded-xl">
          <ViewTab icon={<CalendarDays className="w-3.5 h-3.5" />} label="Календарь" active={view === "calendar"} onClick={() => setView("calendar")} />
          <ViewTab icon={<LayoutList className="w-3.5 h-3.5" />} label="Список" active={view === "list"} onClick={() => setView("list")} />
          <ViewTab icon={<BarChart3 className="w-3.5 h-3.5" />} label="Статистика" active={view === "stats"} onClick={() => setView("stats")} />
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array(4).fill(0).map((_, i) => <div key={i} className="h-20 bg-secondary/30 rounded-2xl animate-pulse" />)}
        </div>
      ) : workouts?.length === 0 && view !== "stats" ? (
        <div className="text-center py-24 text-muted-foreground border-2 border-dashed border-white/8 rounded-2xl">
          <Dumbbell className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="font-medium">Тренировок ещё нет</p>
          <p className="text-sm mt-1 opacity-60">Пора начинать!</p>
        </div>
      ) : view === "calendar" ? (
        <CalendarView
          workouts={workouts ?? []}
          month={month}
          onMonthChange={setMonth}
          onSelect={setSelectedId}
          selectedId={selectedId}
        />
      ) : view === "list" ? (
        <ListView
          workouts={workouts ?? []}
          onSelect={setSelectedId}
          onDelete={handleDelete}
          selectedId={selectedId}
        />
      ) : (
        <StatsView />
      )}

      {/* Workout Detail Sheet */}
      <WorkoutDetailSheet
        workoutId={selectedId}
        onClose={() => setSelectedId(null)}
        onDelete={handleDelete}
      />
    </motion.div>
  );
}

function ViewTab({ icon, label, active, onClick }: { icon: React.ReactNode; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all",
        active ? "bg-primary text-white shadow" : "text-muted-foreground hover:text-foreground"
      )}
    >
      {icon} {label}
    </button>
  );
}

// ─── Statistics View ──────────────────────────────────────────────────────────

function StatsView() {
  const { data: stats, isLoading } = useGetStatisticsOverview();

  const volumeData = stats?.weeklyVolumeHistory?.map(w => ({
    name: format(new Date(w.weekStart), 'd MMM', { locale: ru }),
    volume: Math.round(w.totalVolume),
  })) || [];

  if (isLoading) return <div className="h-96 bg-secondary/30 rounded-2xl animate-pulse" />;

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "Тренировок", value: String(stats?.totalWorkouts ?? 0) },
          { label: "Ср. длит.", value: `${Math.round(stats?.averageWorkoutDurationMinutes ?? 0)} мин` },
          { label: "Серия", value: `${stats?.currentStreak ?? 0} дн.`, accent: true },
          { label: "Рекорд", value: `${stats?.longestStreak ?? 0} дн.`, orange: true },
          { label: "Подходов", value: String(stats?.totalSets ?? 0) },
          { label: "Топ группа", value: stats?.mostTrainedMuscle ?? "—", small: true },
        ].map((item, i) => (
          <Card key={i} className="p-4 border-white/5 text-center">
            <p className="text-[11px] text-muted-foreground mb-1">{item.label}</p>
            <p className={cn(
              "font-mono font-bold",
              item.small ? "text-xs text-primary" : "text-xl",
              item.accent ? "text-primary" : item.orange ? "text-orange-400" : ""
            )}>{item.value}</p>
          </Card>
        ))}
      </div>

      {/* Calorie estimation block */}
      {(stats?.averageWorkoutDurationMinutes ?? 0) > 0 && (
        <Card className="p-5 border-white/5">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400 text-lg">🔥</div>
            <div>
              <h3 className="font-bold text-sm">Расход калорий</h3>
              <p className="text-[11px] text-muted-foreground">Средняя оценка для силовых тренировок (~6 ккал/мин)</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-secondary/40 rounded-xl p-4 text-center">
              <p className="text-[11px] text-muted-foreground mb-1">За тренировку</p>
              <p className="font-mono font-bold text-xl text-orange-400">
                ~{Math.round((stats?.averageWorkoutDurationMinutes ?? 0) * 6)}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">ккал</p>
            </div>
            <div className="bg-secondary/40 rounded-xl p-4 text-center">
              <p className="text-[11px] text-muted-foreground mb-1">Всего сожжено</p>
              <p className="font-mono font-bold text-xl text-primary">
                ~{Math.round((stats?.totalWorkouts ?? 0) * (stats?.averageWorkoutDurationMinutes ?? 0) * 6)}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">ккал</p>
            </div>
            <div className="bg-secondary/40 rounded-xl p-4 text-center">
              <p className="text-[11px] text-muted-foreground mb-1">Ср. в неделю</p>
              <p className="font-mono font-bold text-xl text-foreground">
                ~{Math.round((stats?.averageWorkoutDurationMinutes ?? 0) * 6 * 3)}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">ккал</p>
            </div>
          </div>
          <p className="text-[10px] text-muted-foreground/40 mt-3 text-center">
            * Приблизительно. Зависит от веса тела, интенсивности и типа упражнений.
          </p>
        </Card>
      )}

      {/* Weekly volume chart */}
      <Card className="p-6 border-white/5">
        <h3 className="font-bold mb-6">Недельный объём (кг)</h3>
        {volumeData.length === 0 ? (
          <div className="h-56 flex items-center justify-center text-muted-foreground text-sm">Нет данных</div>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={volumeData} barCategoryGap="30%">
                <XAxis dataKey="name" stroke="#666" fontSize={12} tickLine={false} axisLine={false} />
                <RechartsTooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{ backgroundColor: '#1A1B23', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '10px', color: '#fff' }}
                  itemStyle={{ color: 'hsl(var(--primary))', fontWeight: 'bold' }}
                  formatter={(value: number) => [`${value} кг`, 'Объём']}
                />
                <Bar dataKey="volume" fill="hsl(var(--primary))" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </div>
  );
}

// ─── Calendar View ────────────────────────────────────────────────────────────

function CalendarView({ workouts, month, onMonthChange, onSelect, selectedId }: {
  workouts: any[];
  month: Date;
  onMonthChange: (d: Date) => void;
  onSelect: (id: number | null) => void;
  selectedId: number | null;
}) {
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);

  const monthStart = startOfMonth(month);
  const monthEnd = endOfMonth(month);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const firstDow = (getDay(monthStart) + 6) % 7;

  const workoutsInMonth = workouts.filter(w => isSameMonth(parseISO(w.startedAt), month));

  const getWorkoutsForDay = (day: Date) =>
    workouts.filter(w => isSameDay(parseISO(w.startedAt), day));

  const handleDayClick = (day: Date) => {
    const dayW = getWorkoutsForDay(day);
    if (dayW.length === 0) return;
    if (selectedDay && isSameDay(selectedDay, day)) {
      setSelectedDay(null);
    } else {
      setSelectedDay(day);
      if (dayW.length === 1) onSelect(dayW[0].id);
      else onSelect(null);
    }
  };

  const dayWorkouts = selectedDay ? getWorkoutsForDay(selectedDay) : [];

  return (
    <div className="space-y-4">
      <Card className="p-5 border-white/5">
        {/* Month navigation */}
        <div className="flex items-center justify-between mb-5">
          <button onClick={() => { onMonthChange(subMonths(month, 1)); setSelectedDay(null); }} className="p-2 rounded-lg hover:bg-secondary/80 text-muted-foreground hover:text-foreground transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h2 className="font-bold text-lg capitalize">{format(month, "LLLL yyyy", { locale: ru })}</h2>
          <button onClick={() => { onMonthChange(addMonths(month, 1)); setSelectedDay(null); }} className="p-2 rounded-lg hover:bg-secondary/80 text-muted-foreground hover:text-foreground transition-colors">
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 mb-2">
          {DOW.map(d => <div key={d} className="text-center text-[11px] font-medium text-muted-foreground py-1">{d}</div>)}
        </div>

        {/* Day grid */}
        <div className="grid grid-cols-7 gap-1">
          {Array(firstDow).fill(null).map((_, i) => <div key={`e${i}`} />)}
          {days.map(day => {
            const dayW = getWorkoutsForDay(day);
            const hasW = dayW.length > 0;
            const isSel = selectedDay && isSameDay(day, selectedDay);
            const isCur = isToday(day);
            return (
              <button
                key={day.toISOString()}
                onClick={() => handleDayClick(day)}
                className={cn(
                  "relative aspect-square flex flex-col items-center justify-center rounded-xl text-sm font-medium transition-all",
                  hasW ? "cursor-pointer" : "cursor-default",
                  isSel ? "bg-primary text-white shadow-[0_0_16px_hsl(22_100%_57%/0.4)]"
                    : isCur ? "ring-1 ring-primary/40 text-primary"
                      : hasW ? "bg-primary/10 hover:bg-primary/20" : "text-muted-foreground/40"
                )}
              >
                <span>{format(day, "d")}</span>
                {hasW && !isSel && (
                  <div className="absolute bottom-1 flex gap-0.5">
                    {dayW.slice(0, 3).map((_, i) => <div key={i} className="w-1 h-1 rounded-full bg-primary" />)}
                  </div>
                )}
                {hasW && isSel && <Check className="absolute bottom-1 w-2.5 h-2.5 text-white" />}
              </button>
            );
          })}
        </div>

        {/* Month summary */}
        <div className="mt-5 pt-4 border-t border-white/5 flex gap-6 text-sm">
          <div><span className="text-muted-foreground text-xs block">Тренировок</span>
            <p className="font-bold font-mono text-lg text-primary">{workoutsInMonth.length}</p></div>
          <div><span className="text-muted-foreground text-xs block">Объём</span>
            <p className="font-bold font-mono text-lg">{Math.round(workoutsInMonth.reduce((s: number, w: any) => s + (w.totalVolume ?? 0), 0))} кг</p></div>
          <div><span className="text-muted-foreground text-xs block">Подходы</span>
            <p className="font-bold font-mono text-lg">{workoutsInMonth.reduce((s: number, w: any) => s + (w.totalSets ?? 0), 0)}</p></div>
        </div>
      </Card>

      {/* Selected day workouts */}
      <AnimatePresence>
        {selectedDay && dayWorkouts.length > 0 && (
          <motion.div key={selectedDay.toISOString()} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
            <h3 className="font-semibold text-sm text-muted-foreground px-1">{format(selectedDay, "d MMMM yyyy", { locale: ru })}</h3>
            {dayWorkouts.map((w: any) => (
              <WorkoutCard key={w.id} workout={w} onOpen={() => onSelect(w.id)} selected={w.id === selectedId} />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* This month list when no day selected */}
      {!selectedDay && workoutsInMonth.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-semibold text-sm text-muted-foreground px-1">В этом месяце</h3>
          {workoutsInMonth.map((w: any) => (
            <WorkoutCard key={w.id} workout={w} onOpen={() => onSelect(w.id)} selected={w.id === selectedId} />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── List View ────────────────────────────────────────────────────────────────

function ListView({ workouts, onSelect, onDelete, selectedId }: {
  workouts: any[];
  onSelect: (id: number) => void;
  onDelete: (id: number) => void;
  selectedId: number | null;
}) {
  const grouped = workouts.reduce<Record<string, any[]>>((acc, w) => {
    const key = format(parseISO(w.startedAt), "LLLL yyyy", { locale: ru });
    if (!acc[key]) acc[key] = [];
    acc[key].push(w);
    return acc;
  }, {});

  return (
    <div className="space-y-8">
      {Object.entries(grouped).map(([month, ws]) => (
        <div key={month} className="space-y-3">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold capitalize text-muted-foreground">{month}</h2>
            <div className="flex-1 h-px bg-border/40" />
            <span className="text-xs text-muted-foreground">{ws.length} трен.</span>
          </div>
          {ws.map((w: any) => (
            <div key={w.id} className="flex gap-2">
              <div className="flex-1">
                <WorkoutCard workout={w} onOpen={() => onSelect(w.id)} selected={w.id === selectedId} />
              </div>
              <button
                onClick={() => onDelete(w.id)}
                className="shrink-0 h-full px-3 text-muted-foreground/40 hover:text-destructive transition-colors rounded-xl hover:bg-destructive/10"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// ─── Workout Card ─────────────────────────────────────────────────────────────

function WorkoutCard({ workout, onOpen, selected }: {
  workout: any;
  onOpen: () => void;
  selected: boolean;
}) {
  return (
    <Card
      className={cn(
        "p-4 overflow-hidden group cursor-pointer transition-all border",
        selected ? "border-primary/40 bg-primary/5" : "border-white/5 hover:border-white/10"
      )}
      onClick={onOpen}
    >
      <div className="flex items-center gap-4">
        <div className="h-11 w-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
          <Dumbbell className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm truncate group-hover:text-primary transition-colors">{workout.name}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {format(parseISO(workout.startedAt), "d MMMM, HH:mm", { locale: ru })}
            {workout.durationMinutes && <span className="ml-2 opacity-60">· {workout.durationMinutes} мин</span>}
          </p>
        </div>
        <div className="flex gap-4 shrink-0 text-right">
          <div>
            <p className="text-xs text-muted-foreground">Объём</p>
            <p className="text-sm font-mono font-bold">{Math.round(workout.totalVolume)} кг</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Подходы</p>
            <p className="text-sm font-mono font-bold">{workout.totalSets}</p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-muted-foreground/50 group-hover:text-primary shrink-0 transition-colors" />
      </div>
    </Card>
  );
}

// ─── Workout Detail Sheet ─────────────────────────────────────────────────────

function WorkoutDetailSheet({ workoutId, onClose, onDelete }: {
  workoutId: number | null;
  onClose: () => void;
  onDelete: (id: number) => void;
}) {
  const { data: workout, isLoading } = useGetWorkout(workoutId ?? 0, { query: { enabled: workoutId !== null } });
  const createPlanMutation = useCreateWorkoutPlan();
  const [exportDone, setExportDone] = useState(false);

  const exerciseGroups = workout?.sets.reduce<Record<string, { name: string; id: number; sets: any[] }>>((acc, s) => {
    const key = String(s.exerciseId);
    if (!acc[key]) acc[key] = { name: s.exerciseName, id: s.exerciseId, sets: [] };
    acc[key].sets.push(s);
    return acc;
  }, {}) ?? {};
  const groups = Object.values(exerciseGroups);
  const maxVol = Math.max(...groups.map(g => g.sets.reduce((s: number, set: any) => s + (set.weight ?? 0) * (set.reps ?? 0), 0)), 1);

  const handleExportToPlan = async () => {
    if (!workout) return;
    try {
      await createPlanMutation.mutateAsync({
        data: {
          name: `${workout.name} — план`,
          weeks: 4,
          isActive: false,
          days: [{
            dayOfWeek: 0,
            name: "День 1",
            exercises: groups.map(g => ({
              exerciseId: g.id,
              exerciseName: g.name,
              sets: g.sets.length,
              repsPerSet: Math.round(g.sets.reduce((s: number, set: any) => s + (set.reps ?? 0), 0) / Math.max(g.sets.length, 1)),
              weightKg: Math.max(...g.sets.map((s: any) => s.weight ?? 0)),
              restBetweenSets: 90,
              restAfterExercise: 120,
            }))
          }]
        }
      });
      setExportDone(true);
      setTimeout(() => setExportDone(false), 3000);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <Sheet open={workoutId !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto p-0 bg-background border-white/10">
        {isLoading || !workout ? (
          <div className="flex flex-col gap-4 p-6">
            {Array(4).fill(0).map((_, i) => <div key={i} className="h-24 bg-secondary/30 rounded-2xl animate-pulse" />)}
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="px-6 pt-6 pb-5 border-b border-white/5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <h2 className="font-bold text-xl leading-tight">{workout.name}</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    {format(parseISO(workout.startedAt), "d MMMM yyyy, HH:mm", { locale: ru })}
                  </p>
                  {workout.planName && <Badge variant="secondary" className="mt-2 text-xs">{workout.planName}</Badge>}
                </div>
                <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 shrink-0 mt-1">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Stats bar */}
              <div className="mt-5 grid grid-cols-3 gap-3">
                <StatPill icon={<TrendingUp className="w-3.5 h-3.5" />} label="Объём" value={`${Math.round(workout.totalVolume)} кг`} />
                <StatPill icon={<BarChart2 className="w-3.5 h-3.5" />} label="Подходы" value={String(workout.totalSets)} />
                <StatPill icon={<Clock className="w-3.5 h-3.5" />} label="Время" value={workout.durationMinutes ? `${workout.durationMinutes} мин` : "—"} />
              </div>
            </div>

            {/* Exercise breakdown */}
            <div className="px-6 py-5 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Упражнения</h3>
                <button
                  onClick={handleExportToPlan}
                  disabled={createPlanMutation.isPending || exportDone}
                  className={cn(
                    "flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg transition-all",
                    exportDone
                      ? "bg-green-500/20 text-green-400"
                      : "bg-primary/10 text-primary hover:bg-primary/20"
                  )}
                >
                  <Download className="w-3.5 h-3.5" />
                  {exportDone ? "Сохранено!" : createPlanMutation.isPending ? "..." : "В план"}
                </button>
              </div>

              {groups.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">Данные не сохранены</p>}

              {groups.map((group, gi) => {
                const totalVol = group.sets.reduce((s: number, set: any) => s + (set.weight ?? 0) * (set.reps ?? 0), 0);
                const bestSet = group.sets.reduce((best: any, s: any) => {
                  return (s.weight ?? 0) * (s.reps ?? 1) > (best?.weight ?? 0) * (best?.reps ?? 1) ? s : best;
                }, group.sets[0]);
                const volPct = Math.round((totalVol / maxVol) * 100);

                return (
                  <motion.div key={group.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: gi * 0.04 }} className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-secondary/80 overflow-hidden flex items-center justify-center shrink-0 relative">
                        <Dumbbell className="w-4 h-4 text-muted-foreground/30" />
                        <img src={`/images/${group.id}.png`} alt="" className="absolute inset-0 w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm truncate">{group.name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-orange-500 to-primary rounded-full" style={{ width: `${volPct}%` }} />
                          </div>
                          <span className="text-[11px] font-mono text-muted-foreground shrink-0">{Math.round(totalVol)} кг</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-secondary/20 rounded-xl overflow-hidden border border-white/5">
                      <table className="w-full text-xs">
                        <thead className="text-[11px] uppercase text-muted-foreground bg-secondary/30">
                          <tr>
                            <th className="px-3 py-2 text-left w-8">№</th>
                            <th className="px-3 py-2 text-center">Вес</th>
                            <th className="px-3 py-2 text-center">Повторы</th>
                            <th className="px-3 py-2 text-center">Объём</th>
                            <th className="px-3 py-2 text-center w-8"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {group.sets.map((set: any) => {
                            const vol = (set.weight ?? 0) * (set.reps ?? 0);
                            const isBest = set === bestSet && vol > 0;
                            return (
                              <tr key={set.id} className={cn("border-t border-white/5", set.isWarmup && "opacity-50", isBest && "bg-primary/5")}>
                                <td className="px-3 py-2 font-mono text-muted-foreground">{set.setNumber}</td>
                                <td className="px-3 py-2 text-center font-mono font-semibold">{set.weight != null ? `${set.weight} кг` : "—"}</td>
                                <td className="px-3 py-2 text-center font-mono font-semibold">{set.reps ?? "—"}</td>
                                <td className="px-3 py-2 text-center font-mono text-muted-foreground">{vol > 0 ? `${Math.round(vol)} кг` : "—"}</td>
                                <td className="px-3 py-2 text-center">{isBest && <Flame className="w-3 h-3 text-primary mx-auto" />}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      {bestSet && (bestSet.weight ?? 0) > 0 && (
                        <div className="px-3 py-2 border-t border-white/5 flex items-center justify-between bg-secondary/10">
                          <span className="text-[11px] text-muted-foreground">Лучший подход</span>
                          <span className="text-[11px] font-mono font-bold text-primary">{bestSet.weight} кг × {bestSet.reps}</span>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Delete */}
            <div className="px-6 pb-8 pt-2">
              <Button variant="ghost" className="w-full text-destructive hover:text-destructive hover:bg-destructive/10 gap-2" onClick={() => { onDelete(workout.id); onClose(); }}>
                <Trash2 className="w-4 h-4" /> Удалить тренировку
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function StatPill({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="bg-secondary/50 rounded-xl p-3 flex flex-col items-center gap-1 border border-white/5">
      <div className="flex items-center gap-1 text-muted-foreground">{icon}</div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-mono font-bold text-sm">{value}</p>
    </div>
  );
}

