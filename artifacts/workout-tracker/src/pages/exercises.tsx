import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Plus, Filter, Dumbbell, X, Check } from "lucide-react";
import { Button, Card, Input, Badge, Modal } from "@/components/ui";
import { useListExercises, useCreateExercise } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

const CATEGORY_LABELS: Record<string, string> = {
  chest: "Грудь", back: "Спина", shoulders: "Плечи", arms: "Руки",
  legs: "Ноги", core: "Пресс", cardio: "Кардио", fullbody: "Всё тело", other: "Другое",
};

const CATEGORY_COLORS: Record<string, string> = {
  chest: "text-orange-400 bg-orange-400/10", back: "text-blue-400 bg-blue-400/10",
  shoulders: "text-yellow-400 bg-yellow-400/10", arms: "text-purple-400 bg-purple-400/10",
  legs: "text-green-400 bg-green-400/10", core: "text-red-400 bg-red-400/10",
  cardio: "text-pink-400 bg-pink-400/10", fullbody: "text-cyan-400 bg-cyan-400/10",
  other: "text-gray-400 bg-gray-400/10",
};

const EQUIPMENT_LABELS: Record<string, string> = {
  barbell: "Штанга", dumbbell: "Гантели", machine: "Тренажёр", cable: "Блок",
  bodyweight: "Своё тело", kettlebell: "Гиря", bands: "Резинки", other: "Другое",
};

const GROUP_NAMES: Record<number, string> = {
  1: "Грудь", 2: "Спина (горизонтальная тяга)", 3: "Ноги (квадрицепс)",
  4: "Бицепс", 5: "Плечи (жим)", 6: "Трицепс", 7: "Спина (вертикальная тяга)",
  8: "Бицепс бедра", 9: "Пресс", 10: "Ягодицы и поясница", 11: "Плечи (подъёмы)", 12: "Икры",
};

const CATEGORIES = Object.keys(CATEGORY_LABELS) as string[];
const EQUIPMENTS = Object.keys(EQUIPMENT_LABELS) as string[];
const MUSCLES = ["Грудь", "Широчайшие", "Ромбовидные", "Трапеция", "Дельты", "Бицепс", "Трицепс", "Квадрицепс", "Бицепс бедра", "Ягодицы", "Икры", "Пресс", "Поясница", "Предплечья"];

export default function Exercises() {
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const { data: exercises, isLoading } = useListExercises({ search: search || undefined });

  const grouped = exercises?.reduce<Record<string, typeof exercises>>((acc, ex) => {
    const key = ex.swapGroupId != null ? String(ex.swapGroupId) : "other";
    if (!acc[key]) acc[key] = [];
    acc[key].push(ex);
    return acc;
  }, {});

  const groupKeys = grouped ? Object.keys(grouped).sort((a, b) => Number(a) - Number(b)) : [];
  const isSearching = search.length > 0;

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold">База упражнений</h1>
          <p className="text-muted-foreground mt-1">{exercises?.length ?? "..."} упражнений в 12 группах</p>
        </div>
        <Button className="gap-2 btn-glow text-white border-0" onClick={() => setModalOpen(true)}>
          <Plus className="w-4 h-4" /> Добавить упражнение
        </Button>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            className="pl-10 h-12 bg-secondary/50 border-white/5 rounded-xl"
            placeholder="Поиск по названию или мышцам..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button variant="secondary" size="icon" className="h-12 w-12 shrink-0 rounded-xl" onClick={() => setSearch("")}>
          {search ? <X className="w-5 h-5" /> : <Filter className="w-5 h-5" />}
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array(9).fill(0).map((_, i) => <div key={i} className="h-40 bg-secondary/30 rounded-2xl animate-pulse" />)}
        </div>
      ) : isSearching ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {exercises?.map((ex, i) => <ExerciseCard key={ex.id} ex={ex} i={i} />)}
        </div>
      ) : (
        <div className="space-y-10">
          {groupKeys.map((key) => {
            const groupExercises = grouped![key];
            const groupNum = Number(key);
            const groupName = GROUP_NAMES[groupNum] || "Другое";
            return (
              <div key={key}>
                <div className="flex items-center gap-3 mb-4">
                  <span className="w-7 h-7 rounded-lg bg-primary/20 flex items-center justify-center text-primary text-xs font-bold">{key}</span>
                  <h2 className="text-lg font-bold">{groupName}</h2>
                  <div className="flex-1 h-px bg-border/50" />
                  <span className="text-xs text-muted-foreground">{groupExercises.length} упр.</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {groupExercises.map((ex, i) => <ExerciseCard key={ex.id} ex={ex} i={i} />)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AddExerciseModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </motion.div>
  );
}

// ─── Add Exercise Modal ───────────────────────────────────────────────────────

function AddExerciseModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const createMutation = useCreateExercise();
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [category, setCategory] = useState("other");
  const [equipment, setEquipment] = useState("other");
  const [selectedMuscles, setSelectedMuscles] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");

  const toggleMuscle = (m: string) => {
    setSelectedMuscles(prev => prev.includes(m) ? prev.filter(x => x !== m) : [...prev, m]);
  };

  const handleSubmit = async () => {
    if (!name.trim()) { setError("Введите название упражнения"); return; }
    if (selectedMuscles.length === 0) { setError("Выберите хотя бы одну группу мышц"); return; }
    setError("");
    try {
      await createMutation.mutateAsync({
        data: {
          name: name.trim(),
          category: category as any,
          equipment: equipment as any,
          muscleGroups: selectedMuscles,
          description: description || null,
        }
      });
      queryClient.invalidateQueries({ queryKey: ["/exercises"] });
      setName(""); setCategory("other"); setEquipment("other");
      setSelectedMuscles([]); setDescription("");
      onClose();
    } catch (e: any) {
      setError(e.message || "Ошибка создания упражнения");
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Новое упражнение">
      <div className="space-y-5">
        {/* Name */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 block">Название *</label>
          <Input
            placeholder="Жим штанги лёжа"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-11"
            autoFocus
          />
        </div>

        {/* Category */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Категория</label>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map(c => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-medium transition-all border",
                  category === c
                    ? "bg-primary text-white border-primary shadow-[0_0_10px_hsl(22_100%_57%/0.3)]"
                    : "border-white/10 text-muted-foreground hover:border-white/20 hover:text-foreground"
                )}
              >
                {CATEGORY_LABELS[c]}
              </button>
            ))}
          </div>
        </div>

        {/* Equipment */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Снаряжение</label>
          <div className="flex flex-wrap gap-2">
            {EQUIPMENTS.map(e => (
              <button
                key={e}
                onClick={() => setEquipment(e)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-medium transition-all border",
                  equipment === e
                    ? "bg-primary text-white border-primary shadow-[0_0_10px_hsl(22_100%_57%/0.3)]"
                    : "border-white/10 text-muted-foreground hover:border-white/20 hover:text-foreground"
                )}
              >
                {EQUIPMENT_LABELS[e]}
              </button>
            ))}
          </div>
        </div>

        {/* Muscle groups */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Группы мышц *</label>
          <div className="flex flex-wrap gap-2">
            {MUSCLES.map(m => {
              const selected = selectedMuscles.includes(m);
              return (
                <button
                  key={m}
                  onClick={() => toggleMuscle(m)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-medium transition-all border flex items-center gap-1.5",
                    selected
                      ? "bg-primary/20 text-primary border-primary/40"
                      : "border-white/10 text-muted-foreground hover:border-white/20 hover:text-foreground"
                  )}
                >
                  {selected && <Check className="w-3 h-3" />}
                  {m}
                </button>
              );
            })}
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 block">Описание (опционально)</label>
          <textarea
            className="w-full h-20 bg-secondary/50 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:border-primary/40"
            placeholder="Техника выполнения, советы..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {error && <p className="text-xs text-destructive bg-destructive/10 px-3 py-2 rounded-lg">{error}</p>}

        <div className="flex gap-3 pt-1">
          <Button variant="secondary" className="flex-1" onClick={onClose}>Отмена</Button>
          <Button
            className="flex-1 btn-glow text-white border-0"
            onClick={handleSubmit}
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? "Создание..." : "Создать упражнение"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ─── Exercise Card ────────────────────────────────────────────────────────────

function ExerciseCard({ ex, i }: { ex: { id: number; name: string; category: string; muscleGroups: string[]; equipment: string; isCustom: boolean; swapGroupId?: number | null }, i: number }) {
  const [imgError, setImgError] = useState(false);
  const catClass = CATEGORY_COLORS[ex.category] || "text-gray-400 bg-gray-400/10";

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }}>
      <Card className="overflow-hidden hover:border-primary/30 transition-all duration-200 cursor-pointer group card-orange-hover h-full flex flex-col">
        <div className="relative h-36 bg-secondary/60 overflow-hidden">
          {!imgError ? (
            <img src={`/images/${ex.id}.png`} alt={ex.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" onError={() => setImgError(true)} />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Dumbbell className="w-12 h-12 text-muted-foreground/30" />
            </div>
          )}
          <div className="absolute top-2 left-2">
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${catClass}`}>{CATEGORY_LABELS[ex.category] || ex.category}</span>
          </div>
          {ex.isCustom && (
            <div className="absolute top-2 right-2">
              <Badge variant="outline" className="text-[10px] border-primary text-primary bg-background/80">МОЁ</Badge>
            </div>
          )}
        </div>
        <div className="p-4 flex flex-col flex-1">
          <h3 className="font-bold text-sm leading-snug group-hover:text-primary transition-colors mb-2">{ex.name}</h3>
          <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
            {ex.muscleGroups.slice(0, 2).map(m => (
              <Badge key={m} variant="outline" className="text-[10px] bg-background/50 border-white/10">{m}</Badge>
            ))}
            <Badge variant="secondary" className="text-[10px]">{EQUIPMENT_LABELS[ex.equipment] || ex.equipment}</Badge>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
