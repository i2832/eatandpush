import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Dumbbell, Plus, X, Search, Check, Timer, ArrowLeftRight, ChevronDown, Play, Calendar, ChevronRight, Layers, ChevronUp, ArrowUp, ArrowDown } from "lucide-react";
import { Button, Card, Input, Modal, Badge } from "@/components/ui";
import { useWorkoutSession, WorkoutExerciseGroup } from "@/hooks/use-workout-session";
import { useListExercises, useCreateWorkout, useAddSet, useListWorkoutPlans, useGetWorkoutPlan, Exercise } from "@workspace/api-client-react";
import { formatDuration, cn } from "@/lib/utils";

const EQUIPMENT_LABELS: Record<string, string> = {
  barbell: "Штанга", dumbbell: "Гантели", machine: "Тренажёр", cable: "Блок",
  bodyweight: "Своё тело", kettlebell: "Гиря", bands: "Резинки", other: "Другое",
};

const REST_PRESETS = [30, 60, 90, 120, 180, 300];

export default function ActiveWorkout() {
  const [, setLocation] = useLocation();
  const {
    state, startWorkout, addExercise, replaceExercise, addSet, updateSet, removeExercise,
    moveExerciseUp, moveExerciseDown,
    setRestDuration, setGlobalRestDuration, stopRest, endWorkout
  } = useWorkoutSession();

  const [elapsed, setElapsed] = useState(0);
  const [exerciseModalOpen, setExerciseModalOpen] = useState(false);
  const [replacingGroupId, setReplacingGroupId] = useState<string | null>(null);
  const [replacingSwapGroupId, setReplacingSwapGroupId] = useState<number | null | undefined>(undefined);
  const [exerciseSearch, setExerciseSearch] = useState("");
  const [timerSettingsOpen, setTimerSettingsOpen] = useState(false);
  const timerRef = useRef<HTMLDivElement>(null);
  const [launchPlanId, setLaunchPlanId] = useState<number | null>(null);

  const { data: allExercises } = useListExercises();
  const { data: plans } = useListWorkoutPlans();
  const { data: launchPlanData } = useGetWorkoutPlan(launchPlanId ?? 0, { query: { enabled: launchPlanId !== null } });
  const createWorkoutMutation = useCreateWorkout();
  const addSetMutation = useAddSet();

  const handleStartFromPlanDay = (plan: any, day: any) => {
    const sessionExercises: WorkoutExerciseGroup[] = (day.exercises ?? [])
      .map((pe: any) => {
        const exercise = allExercises?.find((e: Exercise) => e.id === pe.exerciseId);
        if (!exercise) return null;
        return {
          id: crypto.randomUUID(),
          exercise,
          sets: Array.from({ length: Math.max(pe.sets ?? 3, 1) }, (_, i) => ({
            id: crypto.randomUUID(),
            setNumber: i + 1,
            weight: pe.weightKg ?? '',
            reps: pe.repsPerSet ?? '',
            isWarmup: false,
            completed: false,
          })),
        };
      })
      .filter(Boolean) as WorkoutExerciseGroup[];
    setLaunchPlanId(null);
    startWorkout(`${plan.name} — ${day.name}`, plan.id, sessionExercises);
  };

  // Elapsed timer
  useEffect(() => {
    if (!state.isActive || !state.startedAt) return;
    const start = new Date(state.startedAt).getTime();
    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [state.isActive, state.startedAt]);

  // Close timer settings on outside click
  useEffect(() => {
    if (!timerSettingsOpen) return;
    const handler = (e: MouseEvent) => {
      if (timerRef.current && !timerRef.current.contains(e.target as Node)) {
        setTimerSettingsOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [timerSettingsOpen]);

  const handleFinishWorkout = async () => {
    try {
      const finalState = endWorkout();
      const workout = await createWorkoutMutation.mutateAsync({
        data: {
          name: finalState.name,
          startedAt: new Date(finalState.startedAt || new Date()),
          planId: finalState.planId,
        }
      });

      for (const group of finalState.exercises) {
        for (const set of group.sets) {
          if (set.completed && set.weight !== '' && set.reps !== '') {
            await addSetMutation.mutateAsync({
              id: workout.id,
              data: {
                exerciseId: group.exercise.id,
                setNumber: set.setNumber,
                weight: Number(set.weight),
                reps: Number(set.reps),
                isWarmup: set.isWarmup
              }
            });
          }
        }
      }
      setLocation("/history");
    } catch (e) {
      console.error("Не удалось сохранить тренировку", e);
    }
  };

  const openReplaceModal = (groupId: string) => {
    const group = state.exercises.find(g => g.id === groupId);
    setReplacingGroupId(groupId);
    setReplacingSwapGroupId(group?.exercise.swapGroupId);
    setExerciseModalOpen(true);
    setExerciseSearch("");
  };

  const openAddModal = () => {
    setReplacingGroupId(null);
    setReplacingSwapGroupId(undefined);
    setExerciseModalOpen(true);
    setExerciseSearch("");
  };

  const handleExerciseSelect = (exercise: Exercise) => {
    if (replacingGroupId) replaceExercise(replacingGroupId, exercise);
    else addExercise(exercise);
    setExerciseModalOpen(false);
    setReplacingGroupId(null);
    setReplacingSwapGroupId(undefined);
    setExerciseSearch("");
  };

  const modalExercises = allExercises?.filter(ex => {
    const searchLower = exerciseSearch.toLowerCase();
    const matchesSearch = !exerciseSearch ||
      ex.name.toLowerCase().includes(searchLower) ||
      ex.muscleGroups.some(m => m.toLowerCase().includes(searchLower));
    if (replacingGroupId && replacingSwapGroupId != null) {
      return ex.swapGroupId === replacingSwapGroupId && matchesSearch;
    }
    return matchesSearch;
  });

  const isReplacing = !!replacingGroupId;

  if (!state.isActive) {
    return (
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold">Тренировка</h1>
          <p className="text-muted-foreground mt-1">Выберите план или начните свободную тренировку</p>
        </div>

        {/* Free workout button */}
        <button
          onClick={() => startWorkout("Свободная тренировка")}
          className="w-full group flex items-center gap-5 p-6 rounded-2xl bg-primary/10 border border-primary/20 hover:bg-primary/15 hover:border-primary/40 transition-all text-left"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-white shadow-[0_0_24px_hsl(22_100%_57%/0.4)] shrink-0">
            <Play className="w-7 h-7 fill-white" />
          </div>
          <div className="flex-1">
            <p className="font-bold text-lg text-foreground">Свободная тренировка</p>
            <p className="text-sm text-muted-foreground mt-0.5">Добавляйте упражнения по ходу тренировки</p>
          </div>
          <ChevronRight className="w-5 h-5 text-primary opacity-60 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
        </button>

        {/* Plans section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" />
              Мои планы
            </h2>
            <button onClick={() => setLocation("/plans")} className="text-xs text-muted-foreground hover:text-primary transition-colors">
              Управление →
            </button>
          </div>

          {!plans || plans.length === 0 ? (
            <Card className="p-8 border-white/5 text-center">
              <Layers className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
              <p className="text-muted-foreground text-sm">Планов пока нет</p>
              <button onClick={() => setLocation("/plans")} className="mt-3 text-xs text-primary hover:underline">
                Создать план
              </button>
            </Card>
          ) : (
            <div className="space-y-3">
              {plans.map((plan: any) => (
                <div key={plan.id} className="space-y-2">
                  <button
                    onClick={() => setLaunchPlanId(launchPlanId === plan.id ? null : plan.id)}
                    className="w-full group flex items-center gap-4 p-4 rounded-2xl bg-card border border-white/5 hover:border-primary/30 hover:bg-secondary/60 transition-all text-left"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary shrink-0">
                      <Dumbbell className="w-6 h-6 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm group-hover:text-primary transition-colors truncate">{plan.name}</p>
                      <div className="flex items-center gap-3 mt-1">
                        {plan.days && (
                          <span className="text-xs text-muted-foreground">
                            {plan.days.length} {plan.days.length === 1 ? "день" : plan.days.length <= 4 ? "дня" : "дней"}
                          </span>
                        )}
                        {plan.weeks && <span className="text-xs text-muted-foreground">{plan.weeks} нед.</span>}
                        {plan.isActive && (
                          <span className="text-[10px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">Активный</span>
                        )}
                      </div>
                    </div>
                    <ChevronDown className={cn("w-4 h-4 text-muted-foreground/40 group-hover:text-primary shrink-0 transition-all", launchPlanId === plan.id && "rotate-180 text-primary")} />
                  </button>

                  {/* Day picker */}
                  <AnimatePresence>
                    {launchPlanId === plan.id && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden pl-4"
                      >
                        {!launchPlanData ? (
                          <div className="space-y-2 pb-2">
                            {[1, 2].map(i => <div key={i} className="h-14 bg-secondary/30 rounded-xl animate-pulse" />)}
                          </div>
                        ) : (
                          <div className="space-y-2 pb-2">
                            {launchPlanData.days.map((day: any) => (
                              <button
                                key={day.dayOfWeek}
                                onClick={() => handleStartFromPlanDay(launchPlanData, day)}
                                className="w-full flex items-center gap-3 p-3.5 rounded-xl bg-primary/8 border border-primary/15 hover:bg-primary/15 hover:border-primary/30 transition-all text-left group"
                              >
                                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 shrink-0">
                                  <Play className="w-4 h-4 text-primary fill-primary" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="font-semibold text-sm group-hover:text-primary transition-colors">{day.name}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {day.exercises?.length ?? 0} упр.
                                    {day.exercises?.length > 0 && (
                                      <span className="ml-2 opacity-70">
                                        {day.exercises.slice(0, 2).map((e: any) => e.exerciseName).join(", ")}
                                        {day.exercises.length > 2 && "…"}
                                      </span>
                                    )}
                                  </p>
                                </div>
                                <ChevronRight className="w-4 h-4 text-primary/40 group-hover:text-primary shrink-0" />
                              </button>
                            ))}
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-6 relative pb-28">
      {/* Sticky Header */}
      <div className="flex items-center justify-between sticky top-0 z-30 bg-background/90 backdrop-blur-xl py-4 border-b border-white/5">
        <div>
          <h1 className="text-xl font-bold">{state.name}</h1>
          <div className="flex items-center gap-2 mt-0.5">
            <Timer className="w-3.5 h-3.5 text-primary" />
            <span className="text-primary font-mono text-sm font-semibold">{formatDuration(elapsed)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Global rest timer picker */}
          <div className="relative" ref={timerRef}>
            <button
              onClick={() => setTimerSettingsOpen(v => !v)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-secondary/60 hover:bg-secondary text-sm font-medium transition-colors border border-white/5"
            >
              <Timer className="w-3.5 h-3.5 text-primary" />
              <span className="font-mono text-xs">{formatDuration(state.globalRestDuration)}</span>
              <ChevronDown className={cn("w-3 h-3 text-muted-foreground transition-transform", timerSettingsOpen && "rotate-180")} />
            </button>
            <AnimatePresence>
              {timerSettingsOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  className="absolute right-0 top-full mt-1 z-50 bg-card border border-white/10 rounded-xl shadow-xl p-3 min-w-[200px]"
                >
                  <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mb-2">Отдых между подходами</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {REST_PRESETS.map(s => (
                      <button
                        key={s}
                        onClick={() => { setGlobalRestDuration(s); setTimerSettingsOpen(false); }}
                        className={cn(
                          "py-2 rounded-lg text-xs font-mono font-bold transition-all",
                          state.globalRestDuration === s
                            ? "bg-primary text-white shadow-[0_0_10px_hsl(22_100%_57%/0.3)]"
                            : "bg-secondary/60 text-muted-foreground hover:text-foreground hover:bg-secondary"
                        )}
                      >
                        {formatDuration(s)}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-2 text-center">Применяется ко всем упражнениям</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <Button
            className="btn-glow text-white border-0 font-semibold px-5"
            onClick={handleFinishWorkout}
            disabled={createWorkoutMutation.isPending}
          >
            {createWorkoutMutation.isPending ? "Сохранение..." : "Завершить"}
          </Button>
        </div>
      </div>

      {/* Exercise Cards */}
      <div className="space-y-5">
        <AnimatePresence>
          {state.exercises.map((group) => {
            const ex = group.exercise;
            return (
              <motion.div
                key={group.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
              >
                <Card className="overflow-hidden border-white/5">
                  <div className="flex items-center gap-3 p-4 bg-secondary/30 border-b border-white/5">
                    <ExerciseThumb exerciseId={ex.id} name={ex.name} />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-sm leading-snug text-foreground">{ex.name}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">{ex.muscleGroups.slice(0, 2).join(" · ")}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {ex.swapGroupId != null && (
                        <Button
                          variant="ghost" size="sm"
                          className="h-8 text-xs gap-1 text-muted-foreground hover:text-primary"
                          onClick={() => openReplaceModal(group.id)}
                        >
                          <ArrowLeftRight className="h-3 w-3" /> Заменить
                        </Button>
                      )}
                      {/* Reorder buttons */}
                      <div className="flex flex-col gap-0.5">
                        <button
                          onClick={() => moveExerciseUp(group.id)}
                          className="h-4 w-6 flex items-center justify-center text-muted-foreground/40 hover:text-primary transition-colors rounded"
                        >
                          <ChevronUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => moveExerciseDown(group.id)}
                          className="h-4 w-6 flex items-center justify-center text-muted-foreground/40 hover:text-primary transition-colors rounded"
                        >
                          <ChevronDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <Button
                        variant="ghost" size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
                        onClick={() => removeExercise(group.id)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <table className="w-full text-sm">
                    <thead className="text-[11px] uppercase text-muted-foreground bg-secondary/20">
                      <tr>
                        <th className="px-4 py-2.5 text-center w-10">№</th>
                        <th className="px-4 py-2.5 text-center">Вес (кг)</th>
                        <th className="px-4 py-2.5 text-center">Повторы</th>
                        <th className="px-4 py-2.5 text-center w-14">✓</th>
                      </tr>
                    </thead>
                    <tbody>
                      <AnimatePresence>
                        {group.sets.map((set) => (
                          <motion.tr
                            key={set.id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className={cn("border-b border-white/5 last:border-0 transition-colors", set.completed && "bg-primary/5")}
                          >
                            <td className="px-4 py-2 text-center font-mono text-xs text-muted-foreground">{set.setNumber}</td>
                            <td className="px-2 py-1.5">
                              <Input
                                type="number" placeholder="кг"
                                className="h-9 text-center font-mono text-sm bg-background/50 border-white/10 rounded-lg"
                                value={set.weight}
                                onChange={(e) => updateSet(group.id, set.id, { weight: e.target.value === '' ? '' : Number(e.target.value) })}
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <Input
                                type="number" placeholder="повт."
                                className="h-9 text-center font-mono text-sm bg-background/50 border-white/10 rounded-lg"
                                value={set.reps}
                                onChange={(e) => updateSet(group.id, set.id, { reps: e.target.value === '' ? '' : Number(e.target.value) })}
                              />
                            </td>
                            <td className="px-3 py-1.5 text-center">
                              <button
                                onClick={() => updateSet(group.id, set.id, { completed: !set.completed })}
                                className={cn(
                                  "h-8 w-8 rounded-lg flex items-center justify-center transition-all mx-auto",
                                  set.completed
                                    ? "bg-primary text-white shadow-[0_0_12px_hsl(22_100%_57%/0.4)]"
                                    : "bg-secondary text-muted-foreground hover:bg-secondary/80"
                                )}
                              >
                                <Check className="h-4 w-4" />
                              </button>
                            </td>
                          </motion.tr>
                        ))}
                      </AnimatePresence>
                    </tbody>
                  </table>
                  <div className="p-2">
                    <Button
                      variant="ghost" size="sm"
                      className="w-full text-xs text-muted-foreground hover:text-primary"
                      onClick={() => addSet(group.id)}
                    >
                      <Plus className="h-3 w-3 mr-1" /> Добавить подход
                    </Button>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </AnimatePresence>

        <Button
          variant="outline"
          className="w-full border-dashed border-white/10 py-8 text-muted-foreground hover:text-primary hover:border-primary/40 rounded-2xl"
          onClick={openAddModal}
        >
          <Plus className="h-5 w-5 mr-2" /> Добавить упражнение
        </Button>
      </div>

      {/* Circular Rest Timer Overlay */}
      <AnimatePresence>
        {state.restTimer.active && (
          <CircularRestTimer
            timeLeft={state.restTimer.timeLeft}
            initialDuration={state.restTimer.initialDuration}
            onAddTime={(s) => setRestDuration(state.restTimer.timeLeft + s)}
            onSkip={stopRest}
          />
        )}
      </AnimatePresence>

      {/* Exercise Selection Modal */}
      <Modal
        isOpen={exerciseModalOpen}
        onClose={() => { setExerciseModalOpen(false); setExerciseSearch(""); setReplacingGroupId(null); setReplacingSwapGroupId(undefined); }}
        title={isReplacing ? "Заменить упражнение" : "Выбрать упражнение"}
      >
        <div className="space-y-3">
          {isReplacing && (
            <div className="flex items-center gap-2 px-3 py-2 bg-primary/10 rounded-lg border border-primary/20">
              <ArrowLeftRight className="h-4 w-4 text-primary shrink-0" />
              <p className="text-xs text-primary">Показаны взаимозаменяемые упражнения</p>
            </div>
          )}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input className="pl-10 h-11" placeholder="Поиск..." value={exerciseSearch} onChange={(e) => setExerciseSearch(e.target.value)} />
          </div>
          <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
            {modalExercises?.length === 0 && <p className="text-center text-muted-foreground py-8 text-sm">Упражнения не найдены</p>}
            {modalExercises?.map(ex => (
              <button
                key={ex.id}
                onClick={() => handleExerciseSelect(ex)}
                className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-secondary transition-colors border border-transparent hover:border-white/5 text-left group"
              >
                <ExerciseThumb exerciseId={ex.id} name={ex.name} size="sm" />
                <div className="flex-1 min-w-0">
                  <h4 className="font-semibold text-sm group-hover:text-primary transition-colors">{ex.name}</h4>
                  <div className="flex gap-1.5 mt-1 flex-wrap">
                    <Badge variant="secondary" className="text-[10px]">{ex.muscleGroups[0]}</Badge>
                    <Badge variant="outline" className="text-[10px] opacity-60">{EQUIPMENT_LABELS[ex.equipment] || ex.equipment}</Badge>
                  </div>
                </div>
                <Plus className="h-4 w-4 text-primary opacity-50 group-hover:opacity-100 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ─── Circular Rest Timer ──────────────────────────────────────────────────────

function CircularRestTimer({ timeLeft, initialDuration, onAddTime, onSkip }: {
  timeLeft: number;
  initialDuration: number;
  onAddTime: (s: number) => void;
  onSkip: () => void;
}) {
  const radius = 54;
  const stroke = 5;
  const normalizedRadius = radius - stroke / 2;
  const circumference = 2 * Math.PI * normalizedRadius;
  const progress = Math.max(0, timeLeft / Math.max(initialDuration, 1));
  const dashOffset = circumference * (1 - progress);

  // Color: green when plenty of time, orange → red as it runs out
  const ringColor = progress > 0.5
    ? "hsl(22 100% 57%)"    // orange (primary)
    : progress > 0.2
      ? "hsl(38 100% 55%)"   // yellow-orange
      : "hsl(0 85% 55%)";    // red

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.8, y: 20 }}
      transition={{ type: "spring", stiffness: 260, damping: 20 }}
      className="fixed inset-0 z-50 flex items-center justify-center"
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-background/70 backdrop-blur-sm" onClick={onSkip} />

      {/* Timer card */}
      <div className="relative z-10 flex flex-col items-center gap-6 bg-card border border-white/10 rounded-3xl p-8 shadow-2xl mx-4">
        <p className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">Отдых</p>

        {/* SVG Circular progress */}
        <div className="relative">
          <svg width={radius * 2} height={radius * 2}>
            {/* Background track */}
            <circle
              cx={radius} cy={radius} r={normalizedRadius}
              fill="none"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth={stroke}
            />
            {/* Progress arc */}
            <circle
              cx={radius} cy={radius} r={normalizedRadius}
              fill="none"
              stroke={ringColor}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${radius} ${radius})`}
              style={{ transition: "stroke-dashoffset 1s linear, stroke 0.5s ease" }}
            />
            {/* Glow effect */}
            <circle
              cx={radius} cy={radius} r={normalizedRadius}
              fill="none"
              stroke={ringColor}
              strokeWidth={stroke + 4}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${radius} ${radius})`}
              opacity={0.15}
              style={{ transition: "stroke-dashoffset 1s linear, stroke 0.5s ease" }}
            />
          </svg>

          {/* Center time display */}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-4xl font-bold tabular-nums" style={{ color: ringColor }}>
              {String(Math.floor(timeLeft / 60)).padStart(2, '0')}:{String(timeLeft % 60).padStart(2, '0')}
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => onAddTime(-30)}
            className="px-4 py-2 rounded-xl bg-secondary/70 text-sm font-mono font-bold text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          >
            −30с
          </button>
          <button
            onClick={() => onAddTime(30)}
            className="px-4 py-2 rounded-xl bg-secondary/70 text-sm font-mono font-bold text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          >
            +30с
          </button>
          <button
            onClick={onSkip}
            className="px-5 py-2 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors shadow-[0_0_16px_hsl(22_100%_57%/0.35)]"
          >
            Пропустить
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Exercise Thumb ───────────────────────────────────────────────────────────

function ExerciseThumb({ exerciseId, name, size = "md" }: { exerciseId: number; name: string; size?: "sm" | "md" }) {
  const [imgError, setImgError] = useState(false);
  const cls = size === "sm" ? "w-12 h-12 rounded-lg shrink-0" : "w-14 h-14 rounded-xl shrink-0";

  return (
    <div className={`${cls} bg-secondary/80 overflow-hidden flex items-center justify-center`}>
      {!imgError ? (
        <img src={`/images/${exerciseId}.png`} alt={name} className="w-full h-full object-cover" onError={() => setImgError(true)} />
      ) : (
        <Dumbbell className="w-5 h-5 text-muted-foreground/40" />
      )}
    </div>
  );
}
