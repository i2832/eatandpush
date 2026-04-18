import { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Download, Upload, Pencil, Trash2, Map, Check,
  X, Search, Dumbbell, Clock, ChevronDown, ChevronUp,
  ArrowLeftRight, FileJson, Copy
} from "lucide-react";
import { Button, Card, Badge, Input } from "@/components/ui";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  useListWorkoutPlans,
  useCreateWorkoutPlan,
  useUpdateWorkoutPlan,
  useDeleteWorkoutPlan,
  useListExercises,
  WorkoutPlan,
  WorkoutPlanExercise,
  WorkoutPlanDay,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

// ─── Types ───────────────────────────────────────────────────────────────────

type DraftExercise = {
  _key: string;
  exerciseId?: number | null;
  exerciseName: string;
  sets: number;
  repsPerSet: number;
  weightKg?: number | null;
  restBetweenSets: number;
  restAfterExercise: number;
  notes?: string | null;
};

type DraftDay = {
  _key: string;
  dayOfWeek: number;
  name: string;
  exercises: DraftExercise[];
  notes?: string | null;
};

type DraftPlan = {
  name: string;
  description: string;
  weeks: number;
  isActive: boolean;
  days: DraftDay[];
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const uid = () => Math.random().toString(36).slice(2);

const DAYS_OF_WEEK = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"];

const emptyExercise = (): DraftExercise => ({
  _key: uid(),
  exerciseId: null,
  exerciseName: "",
  sets: 3,
  repsPerSet: 8,
  weightKg: null,
  restBetweenSets: 90,
  restAfterExercise: 120,
  notes: null,
});

const emptyDay = (index: number): DraftDay => ({
  _key: uid(),
  dayOfWeek: index % 7,
  name: `День ${index + 1}`,
  exercises: [],
  notes: null,
});

const emptyPlan = (): DraftPlan => ({
  name: "",
  description: "",
  weeks: 4,
  isActive: false,
  days: [],
});

function formatSeconds(s: number) {
  if (s < 60) return `${s}с`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem === 0 ? `${m}мин` : `${m}м ${rem}с`;
}

function planToExport(plan: WorkoutPlan) {
  const { id, createdAt, currentWeek, ...rest } = plan as any;
  return rest;
}

function downloadJson(data: object, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function planToDraft(plan: WorkoutPlan): DraftPlan {
  return {
    name: plan.name,
    description: plan.description ?? "",
    weeks: plan.weeks,
    isActive: plan.isActive,
    days: (plan.days as any[]).map((d: any) => ({
      _key: uid(),
      dayOfWeek: d.dayOfWeek,
      name: d.name,
      notes: d.notes ?? null,
      exercises: (d.exercises ?? []).map((e: any) => ({
        _key: uid(),
        exerciseId: e.exerciseId ?? null,
        exerciseName: e.exerciseName ?? "",
        sets: e.sets ?? 3,
        repsPerSet: e.repsPerSet ?? 8,
        weightKg: e.weightKg ?? null,
        restBetweenSets: e.restBetweenSets ?? 90,
        restAfterExercise: e.restAfterExercise ?? 120,
        notes: e.notes ?? null,
      })),
    })),
  };
}

function draftToApi(draft: DraftPlan) {
  return {
    name: draft.name,
    description: draft.description || null,
    weeks: draft.weeks,
    isActive: draft.isActive,
    days: draft.days.map(d => ({
      dayOfWeek: d.dayOfWeek,
      name: d.name,
      notes: d.notes || null,
      exercises: d.exercises.map(e => ({
        exerciseId: e.exerciseId ?? null,
        exerciseName: e.exerciseName,
        sets: e.sets,
        repsPerSet: e.repsPerSet,
        weightKg: e.weightKg ?? null,
        restBetweenSets: e.restBetweenSets,
        restAfterExercise: e.restAfterExercise,
        notes: e.notes || null,
      })),
    })),
  };
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function Plans() {
  const { data: plans, isLoading } = useListWorkoutPlans();
  const createMutation = useCreateWorkoutPlan();
  const updateMutation = useUpdateWorkoutPlan();
  const deleteMutation = useDeleteWorkoutPlan();
  const queryClient = useQueryClient();

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<number | null>(null);
  const [draft, setDraft] = useState<DraftPlan>(emptyPlan());
  const importRef = useRef<HTMLInputElement>(null);

  const openCreate = () => {
    setDraft(emptyPlan());
    setEditingPlanId(null);
    setEditorOpen(true);
  };

  const openEdit = (plan: WorkoutPlan) => {
    setDraft(planToDraft(plan));
    setEditingPlanId(plan.id);
    setEditorOpen(true);
  };

  const handleSave = async () => {
    if (!draft.name.trim()) return;
    const body = draftToApi(draft);
    if (editingPlanId) {
      await updateMutation.mutateAsync({ id: editingPlanId, data: body as any });
    } else {
      await createMutation.mutateAsync({ data: body as any });
    }
    queryClient.invalidateQueries({ queryKey: ["/workout-plans"] });
    setEditorOpen(false);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Удалить план?")) return;
    await deleteMutation.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: ["/workout-plans"] });
  };

  const handleExport = (plan: WorkoutPlan) => {
    downloadJson(planToExport(plan), `plan-${plan.name.replace(/\s+/g, "-")}.json`);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const data = JSON.parse(ev.target?.result as string);
        const d = planToDraft({ id: 0, currentWeek: 1, createdAt: "", ...data });
        setDraft({ ...d, name: data.name || "Импортированный план" });
        setEditingPlanId(null);
        setEditorOpen(true);
      } catch {
        alert("Ошибка чтения файла — убедитесь, что это корректный JSON-план.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Планы тренировок</h1>
          <p className="text-muted-foreground mt-1">Создавай, импортируй и экспортируй программы.</p>
        </div>
        <div className="flex gap-2">
          <input ref={importRef} type="file" accept=".json" className="hidden" onChange={handleImport} />
          <Button variant="secondary" className="gap-2" onClick={() => importRef.current?.click()}>
            <Upload className="w-4 h-4" /> Импорт
          </Button>
          <Button className="gap-2 btn-glow border-0 text-white" onClick={openCreate}>
            <Plus className="w-4 h-4" /> Создать план
          </Button>
        </div>
      </div>

      {/* Plans Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map(i => <div key={i} className="h-52 bg-secondary/30 rounded-2xl animate-pulse" />)}
        </div>
      ) : plans?.length === 0 ? (
        <Card className="p-10 border-dashed border-2 border-white/10 flex flex-col items-center justify-center text-center bg-transparent">
          <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mb-4">
            <Map className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="font-bold text-lg">Планов пока нет</h3>
          <p className="text-muted-foreground text-sm mt-2 max-w-sm">Создай программу или импортируй из JSON-файла.</p>
          <div className="flex gap-3 mt-6">
            <Button variant="secondary" className="gap-2" onClick={() => importRef.current?.click()}>
              <Upload className="w-4 h-4" /> Импорт
            </Button>
            <Button className="gap-2 btn-glow border-0 text-white" onClick={openCreate}>
              <Plus className="w-4 h-4" /> Создать план
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <AnimatePresence>
            {plans?.map(plan => (
              <motion.div key={plan.id} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }}>
                <PlanCard
                  plan={plan}
                  onEdit={() => openEdit(plan)}
                  onDelete={() => handleDelete(plan.id)}
                  onExport={() => handleExport(plan)}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Plan Editor Sheet */}
      <Sheet open={editorOpen} onOpenChange={setEditorOpen}>
        <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto p-0 bg-background border-white/10">
          <SheetHeader className="px-6 pt-6 pb-4 border-b border-white/5 sticky top-0 bg-background z-10">
            <SheetTitle className="text-xl font-bold">
              {editingPlanId ? "Редактировать план" : "Новый план"}
            </SheetTitle>
          </SheetHeader>
          <div className="px-6 py-6 space-y-8">
            <PlanEditor draft={draft} onChange={setDraft} />
          </div>
          <div className="px-6 pb-6 pt-4 border-t border-white/5 sticky bottom-0 bg-background flex gap-3 justify-end">
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>Отмена</Button>
            <Button
              className="btn-glow border-0 text-white px-8"
              onClick={handleSave}
              disabled={isSaving || !draft.name.trim()}
            >
              {isSaving ? "Сохранение..." : "Сохранить план"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </motion.div>
  );
}

// ─── Plan Card ────────────────────────────────────────────────────────────────

function PlanCard({ plan, onEdit, onDelete, onExport }: {
  plan: WorkoutPlan;
  onEdit: () => void;
  onDelete: () => void;
  onExport: () => void;
}) {
  const days = plan.days as any[];
  const totalExercises = days.reduce((s: number, d: any) => s + (d.exercises?.length ?? 0), 0);

  return (
    <Card className="p-6 border-white/5 hover:border-primary/20 transition-all flex flex-col justify-between relative overflow-hidden group card-orange-hover">
      {plan.isActive && (
        <div className="absolute top-3 right-3">
          <span className="flex items-center gap-1 text-[11px] font-bold text-primary bg-primary/10 border border-primary/20 rounded-full px-2 py-0.5">
            <Check className="w-3 h-3" /> Активный
          </span>
        </div>
      )}

      <div>
        <div className="flex gap-2 items-center mb-3">
          <Badge variant="secondary" className="text-xs">{plan.weeks} нед.</Badge>
          <Badge variant="outline" className="text-xs border-white/10">{days.length} дней</Badge>
          {totalExercises > 0 && (
            <Badge variant="outline" className="text-xs border-white/10">{totalExercises} упр.</Badge>
          )}
        </div>
        <h3 className="font-bold text-xl mb-1 group-hover:text-primary transition-colors pr-20">{plan.name}</h3>
        {plan.description && (
          <p className="text-muted-foreground text-sm line-clamp-2">{plan.description}</p>
        )}

        {/* Day preview */}
        {days.length > 0 && (
          <div className="mt-4 space-y-1">
            {days.slice(0, 3).map((d: any, i: number) => (
              <div key={i} className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="w-5 h-5 rounded-md bg-secondary flex items-center justify-center text-[10px] font-bold shrink-0">
                  {DAYS_OF_WEEK[d.dayOfWeek]?.slice(0, 2) ?? d.dayOfWeek}
                </span>
                <span className="font-medium text-foreground/70">{d.name}</span>
                <span className="opacity-60">· {d.exercises?.length ?? 0} упр.</span>
              </div>
            ))}
            {days.length > 3 && (
              <p className="text-xs text-muted-foreground pl-7">+{days.length - 3} ещё...</p>
            )}
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center gap-2 flex-wrap">
        <Button size="sm" className="btn-glow border-0 text-white text-xs h-8" onClick={onEdit}>
          <Pencil className="w-3 h-3 mr-1" /> Редактировать
        </Button>
        <Button variant="secondary" size="sm" className="text-xs h-8" onClick={onExport}>
          <Download className="w-3 h-3 mr-1" /> Экспорт
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive ml-auto" onClick={onDelete}>
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>
    </Card>
  );
}

// ─── Plan Editor ──────────────────────────────────────────────────────────────

function PlanEditor({ draft, onChange }: { draft: DraftPlan; onChange: (d: DraftPlan) => void }) {
  const update = (patch: Partial<DraftPlan>) => onChange({ ...draft, ...patch });

  const addDay = () => {
    update({ days: [...draft.days, emptyDay(draft.days.length)] });
  };

  const updateDay = (key: string, patch: Partial<DraftDay>) => {
    update({ days: draft.days.map(d => d._key === key ? { ...d, ...patch } : d) });
  };

  const removeDay = (key: string) => {
    update({ days: draft.days.filter(d => d._key !== key) });
  };

  return (
    <div className="space-y-8">
      {/* Basic Info */}
      <section className="space-y-4">
        <h2 className="font-bold text-base text-primary uppercase tracking-wider text-xs">Основное</h2>
        <div className="space-y-3">
          <div>
            <label className="text-sm font-medium mb-1.5 block">Название плана *</label>
            <Input
              placeholder="Например: Программа силового базиса"
              value={draft.name}
              onChange={e => update({ name: e.target.value })}
              className="bg-secondary/40 border-white/10"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1.5 block">Описание</label>
            <Textarea
              placeholder="Краткое описание цели и особенностей плана..."
              value={draft.description}
              onChange={e => update({ description: e.target.value })}
              className="bg-secondary/40 border-white/10 resize-none"
              rows={3}
            />
          </div>
          <div className="flex gap-4">
            <div className="flex-1">
              <label className="text-sm font-medium mb-1.5 block">Количество недель</label>
              <Input
                type="number"
                min={1} max={52}
                value={draft.weeks}
                onChange={e => update({ weeks: Math.max(1, Math.min(52, Number(e.target.value))) })}
                className="bg-secondary/40 border-white/10"
              />
            </div>
            <div className="flex-1 flex flex-col">
              <label className="text-sm font-medium mb-1.5 block">Активный план</label>
              <button
                onClick={() => update({ isActive: !draft.isActive })}
                className={cn(
                  "flex items-center gap-2 h-10 px-4 rounded-xl border text-sm font-medium transition-all",
                  draft.isActive
                    ? "bg-primary/15 border-primary/30 text-primary"
                    : "bg-secondary/40 border-white/10 text-muted-foreground hover:text-foreground"
                )}
              >
                <div className={cn("w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center",
                  draft.isActive ? "border-primary" : "border-muted-foreground"
                )}>
                  {draft.isActive && <div className="w-1.5 h-1.5 rounded-full bg-primary" />}
                </div>
                {draft.isActive ? "Активный" : "Не активный"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Days */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-primary uppercase tracking-wider text-xs">Дни тренировок</h2>
          <Button variant="secondary" size="sm" className="gap-1.5 h-8 text-xs" onClick={addDay}>
            <Plus className="w-3 h-3" /> Добавить день
          </Button>
        </div>

        {draft.days.length === 0 && (
          <div className="text-center py-10 border border-dashed border-white/10 rounded-2xl text-muted-foreground text-sm">
            Добавьте хотя бы один день тренировки
          </div>
        )}

        <div className="space-y-4">
          {draft.days.map((day, dayIdx) => (
            <DayEditor
              key={day._key}
              day={day}
              dayIndex={dayIdx}
              onChange={patch => updateDay(day._key, patch)}
              onRemove={() => removeDay(day._key)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

// ─── Day Editor ───────────────────────────────────────────────────────────────

function DayEditor({ day, dayIndex, onChange, onRemove }: {
  day: DraftDay;
  dayIndex: number;
  onChange: (patch: Partial<DraftDay>) => void;
  onRemove: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const addExercise = (ex: DraftExercise) => {
    onChange({ exercises: [...day.exercises, ex] });
  };

  const updateExercise = (key: string, patch: Partial<DraftExercise>) => {
    onChange({ exercises: day.exercises.map(e => e._key === key ? { ...e, ...patch } : e) });
  };

  const removeExercise = (key: string) => {
    onChange({ exercises: day.exercises.filter(e => e._key !== key) });
  };

  const moveExercise = (key: string, dir: -1 | 1) => {
    const arr = [...day.exercises];
    const idx = arr.findIndex(e => e._key === key);
    const newIdx = idx + dir;
    if (newIdx < 0 || newIdx >= arr.length) return;
    [arr[idx], arr[newIdx]] = [arr[newIdx], arr[idx]];
    onChange({ exercises: arr });
  };

  return (
    <div className="border border-white/10 rounded-2xl overflow-hidden">
      {/* Day Header */}
      <div className="flex items-center gap-3 px-4 py-3 bg-secondary/30">
        <span className="w-6 h-6 rounded-lg bg-primary/20 text-primary text-xs font-bold flex items-center justify-center shrink-0">
          {dayIndex + 1}
        </span>
        <div className="flex-1 flex items-center gap-2 min-w-0">
          <Input
            value={day.name}
            onChange={e => onChange({ name: e.target.value })}
            className="h-8 text-sm bg-transparent border-transparent hover:border-white/10 focus:border-white/20 px-2 font-semibold"
            placeholder="Название дня"
          />
        </div>
        <select
          value={day.dayOfWeek}
          onChange={e => onChange({ dayOfWeek: Number(e.target.value) })}
          className="text-xs bg-secondary border border-white/10 rounded-lg px-2 py-1.5 text-foreground shrink-0"
        >
          {DAYS_OF_WEEK.map((d, i) => <option key={i} value={i}>{d}</option>)}
        </select>
        <button onClick={() => setCollapsed(c => !c)} className="text-muted-foreground hover:text-foreground shrink-0">
          {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
        <button onClick={onRemove} className="text-muted-foreground hover:text-destructive shrink-0">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Day Body */}
      {!collapsed && (
        <div className="px-4 pb-4 pt-3 space-y-3">
          {day.exercises.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-3">Добавьте упражнения</p>
          )}

          {day.exercises.map((ex, exIdx) => (
            <ExerciseRow
              key={ex._key}
              exercise={ex}
              index={exIdx}
              total={day.exercises.length}
              onChange={patch => updateExercise(ex._key, patch)}
              onRemove={() => removeExercise(ex._key)}
              onMoveUp={() => moveExercise(ex._key, -1)}
              onMoveDown={() => moveExercise(ex._key, 1)}
            />
          ))}

          <Button
            variant="outline"
            size="sm"
            className="w-full border-dashed border-white/15 text-muted-foreground hover:text-primary hover:border-primary/30 text-xs h-9"
            onClick={() => setPickerOpen(true)}
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" /> Добавить упражнение
          </Button>
        </div>
      )}

      {/* Exercise Picker */}
      {pickerOpen && (
        <ExercisePicker
          onSelect={ex => { addExercise(ex); setPickerOpen(false); }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}

// ─── Exercise Row ─────────────────────────────────────────────────────────────

function ExerciseRow({ exercise, index, total, onChange, onRemove, onMoveUp, onMoveDown }: {
  exercise: DraftExercise;
  index: number;
  total: number;
  onChange: (patch: Partial<DraftExercise>) => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="border border-white/8 rounded-xl overflow-hidden bg-secondary/20">
      {/* Compact header */}
      <div className="flex items-center gap-2 px-3 py-2.5">
        <span className="text-xs text-muted-foreground font-mono w-4 shrink-0">{index + 1}</span>
        <Input
          value={exercise.exerciseName}
          onChange={e => onChange({ exerciseName: e.target.value })}
          placeholder="Название упражнения"
          className="h-8 text-sm flex-1 bg-transparent border-transparent hover:border-white/10 focus:border-white/20 px-2 min-w-0"
        />
        {/* Quick stats display */}
        <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground shrink-0">
          <span className="bg-secondary px-2 py-0.5 rounded-md font-mono">{exercise.sets}×{exercise.repsPerSet}</span>
          <span className="text-[10px] flex items-center gap-0.5"><Clock className="w-3 h-3" />{formatSeconds(exercise.restBetweenSets)}</span>
        </div>
        <div className="flex items-center shrink-0">
          <button onClick={onMoveUp} disabled={index === 0} className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-20"><ChevronUp className="w-3.5 h-3.5" /></button>
          <button onClick={onMoveDown} disabled={index === total - 1} className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-20"><ChevronDown className="w-3.5 h-3.5" /></button>
          <button onClick={() => setExpanded(e => !e)} className={cn("p-1 transition-colors", expanded ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button onClick={onRemove} className="p-1 text-muted-foreground hover:text-destructive"><X className="w-3.5 h-3.5" /></button>
        </div>
      </div>

      {/* Expanded editor */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 pt-1 border-t border-white/8 grid grid-cols-2 sm:grid-cols-3 gap-3">
              <NumberField label="Подходов" value={exercise.sets} min={1} max={20} onChange={v => onChange({ sets: v })} />
              <NumberField label="Повторов" value={exercise.repsPerSet} min={1} max={100} onChange={v => onChange({ repsPerSet: v })} />
              <NumberField label="Вес (кг)" value={exercise.weightKg ?? ""} onChange={v => onChange({ weightKg: v === "" ? null : Number(v) })} placeholder="необяз." />

              <div className="col-span-2 sm:col-span-3 grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-muted-foreground mb-1 block">Отдых между подходами</label>
                  <RestSelector value={exercise.restBetweenSets} onChange={v => onChange({ restBetweenSets: v })} />
                </div>
                <div>
                  <label className="text-[11px] text-muted-foreground mb-1 block">Отдых после упражнения</label>
                  <RestSelector value={exercise.restAfterExercise} onChange={v => onChange({ restAfterExercise: v })} />
                </div>
              </div>

              <div className="col-span-2 sm:col-span-3">
                <label className="text-[11px] text-muted-foreground mb-1 block">Заметки</label>
                <Input
                  value={exercise.notes ?? ""}
                  onChange={e => onChange({ notes: e.target.value || null })}
                  placeholder="Техника, особенности..."
                  className="h-8 text-sm bg-background/50 border-white/10"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Rest Selector ────────────────────────────────────────────────────────────

const REST_PRESETS = [30, 45, 60, 90, 120, 150, 180, 240, 300];

function RestSelector({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-2">
      <select
        value={REST_PRESETS.includes(value) ? value : "custom"}
        onChange={e => {
          if (e.target.value !== "custom") onChange(Number(e.target.value));
        }}
        className="flex-1 text-xs bg-secondary/60 border border-white/10 rounded-lg px-2 py-1.5 text-foreground"
      >
        {REST_PRESETS.map(s => (
          <option key={s} value={s}>{formatSeconds(s)}</option>
        ))}
        {!REST_PRESETS.includes(value) && <option value="custom">{formatSeconds(value)} (своё)</option>}
      </select>
      <Input
        type="number"
        value={value}
        min={0}
        onChange={e => onChange(Math.max(0, Number(e.target.value)))}
        className="w-16 h-8 text-xs text-center bg-background/50 border-white/10 font-mono"
      />
    </div>
  );
}

// ─── Number Field ─────────────────────────────────────────────────────────────

function NumberField({ label, value, min, max, onChange, placeholder }: {
  label: string;
  value: number | string;
  min?: number;
  max?: number;
  onChange: (v: number | string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="text-[11px] text-muted-foreground mb-1 block">{label}</label>
      <Input
        type="number"
        value={value}
        min={min}
        max={max}
        placeholder={placeholder}
        onChange={e => {
          if (placeholder && e.target.value === "") { onChange(""); return; }
          const n = Number(e.target.value);
          onChange(min !== undefined ? Math.max(min, n) : n);
        }}
        className="h-8 text-sm text-center font-mono bg-background/50 border-white/10"
      />
    </div>
  );
}

// ─── Exercise Picker Modal ────────────────────────────────────────────────────

function ExercisePicker({ onSelect, onClose }: {
  onSelect: (ex: DraftExercise) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [customMode, setCustomMode] = useState(false);
  const [customName, setCustomName] = useState("");
  const { data: exercises } = useListExercises({ search: search || undefined });

  const filtered = exercises?.filter(ex =>
    !search || ex.name.toLowerCase().includes(search.toLowerCase()) ||
    ex.muscleGroups.some(m => m.toLowerCase().includes(search.toLowerCase()))
  );

  const selectFromDb = (ex: { id: number; name: string }) => {
    onSelect({ ...emptyExercise(), exerciseId: ex.id, exerciseName: ex.name });
  };

  const addCustom = () => {
    if (!customName.trim()) return;
    onSelect({ ...emptyExercise(), exerciseName: customName.trim() });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-md bg-card border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
          <h3 className="font-bold text-sm">Выбрать упражнение</h3>
          <div className="flex gap-2">
            <button
              onClick={() => setCustomMode(false)}
              className={cn("text-xs px-3 py-1 rounded-lg transition-colors", !customMode ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground")}
            >
              Из базы
            </button>
            <button
              onClick={() => setCustomMode(true)}
              className={cn("text-xs px-3 py-1 rounded-lg transition-colors", customMode ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground")}
            >
              Новое
            </button>
            <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1"><X className="w-4 h-4" /></button>
          </div>
        </div>

        {customMode ? (
          /* Custom exercise input */
          <div className="p-4 space-y-3">
            <p className="text-xs text-muted-foreground">Введите название нового упражнения. Оно будет добавлено только в этот план.</p>
            <Input
              autoFocus
              value={customName}
              onChange={e => setCustomName(e.target.value)}
              placeholder="Например: Кроссфит бурпи"
              className="bg-secondary/40 border-white/10"
              onKeyDown={e => e.key === "Enter" && addCustom()}
            />
            <Button className="w-full btn-glow border-0 text-white" onClick={addCustom} disabled={!customName.trim()}>
              Добавить
            </Button>
          </div>
        ) : (
          /* DB exercise list */
          <div className="flex flex-col">
            <div className="px-4 pt-3 pb-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  autoFocus
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Поиск по названию..."
                  className="pl-10 bg-secondary/40 border-white/10"
                />
              </div>
            </div>
            <div className="overflow-y-auto max-h-72 px-2 pb-2">
              {filtered?.map(ex => (
                <button
                  key={ex.id}
                  onClick={() => selectFromDb(ex)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-secondary transition-colors text-left group"
                >
                  <div className="w-9 h-9 rounded-lg bg-secondary/80 overflow-hidden flex items-center justify-center shrink-0">
                    <img
                      src={`/images/${ex.id}.png`}
                      alt=""
                      className="w-full h-full object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                    <Dumbbell className="w-4 h-4 text-muted-foreground/40" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium group-hover:text-primary transition-colors">{ex.name}</p>
                    <p className="text-[10px] text-muted-foreground">{ex.muscleGroups.slice(0, 2).join(" · ")}</p>
                  </div>
                  <Plus className="w-4 h-4 text-primary opacity-40 group-hover:opacity-100 shrink-0" />
                </button>
              ))}
              {filtered?.length === 0 && (
                <p className="text-center text-sm text-muted-foreground py-6">Ничего не найдено</p>
              )}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
