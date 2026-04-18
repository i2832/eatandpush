import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Activity, Flame, Trophy, TrendingUp, Plus } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { useGetStatisticsOverview, useListWorkouts } from "@workspace/api-client-react";
import { useWorkoutSession } from "@/hooks/use-workout-session";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { startWorkout, state } = useWorkoutSession();
  
  const { data: stats, isLoading: statsLoading } = useGetStatisticsOverview();
  const { data: recentWorkouts, isLoading: workoutsLoading } = useListWorkouts({ limit: 3 });

  const handleStartWorkout = () => {
    if (!state.isActive) {
      startWorkout("Новая тренировка");
    }
    setLocation("/workout/active");
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-secondary/50 p-8 md:p-12 border border-white/5 isolate">
        <div className="absolute inset-0 z-0 opacity-40 mix-blend-overlay">
          <img src={`${import.meta.env.BASE_URL}images/hero-bg.png`} alt="Фитнес фон" className="w-full h-full object-cover" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent z-0" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <h1 className="text-4xl md:text-5xl font-display font-black text-white">ГОТОВ <span className="text-gradient-orange">ТРЕНИРОВАТЬСЯ?</span></h1>
            <p className="text-muted-foreground text-lg max-w-md">Твоё тело способно на всё. Нужно только убедить в этом свой разум.</p>
          </div>
          
          <Button size="lg" className="btn-glow border-0 text-white w-full md:w-auto text-lg gap-2" onClick={handleStartWorkout}>
            {state.isActive ? <Activity className="animate-pulse" /> : <Plus />}
            {state.isActive ? "Продолжить тренировку" : "Начать тренировку"}
          </Button>
        </div>
      </section>

      {/* Quick Stats Grid */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Тренировок на неделе" value={stats?.workoutsThisWeek || 0} icon={Activity} loading={statsLoading} />
        <StatCard title="Общий объём" value={`${((stats?.totalVolume || 0) / 1000).toFixed(1)}k`} suffix="кг" icon={TrendingUp} loading={statsLoading} />
        <StatCard title="Серия дней" value={stats?.currentStreak || 0} suffix="дн." icon={Flame} iconColor="text-orange-500" loading={statsLoading} />
        <StatCard title="Всего подходов" value={stats?.totalSets || 0} icon={Trophy} iconColor="text-yellow-400" loading={statsLoading} />
      </section>

      {/* Recent Workouts */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-display font-bold">Последние тренировки</h2>
          <Button variant="ghost" onClick={() => setLocation("/history")}>Все</Button>
        </div>
        
        <div className="grid gap-4 md:grid-cols-3">
          {workoutsLoading ? (
            Array(3).fill(0).map((_, i) => <div key={i} className="h-32 bg-secondary/50 rounded-2xl animate-pulse" />)
          ) : recentWorkouts?.length === 0 ? (
            <Card className="col-span-full p-8 text-center flex flex-col items-center justify-center border-dashed border-2 bg-transparent">
              <img src={`${import.meta.env.BASE_URL}images/empty-history.png`} alt="Нет истории" className="w-32 h-32 opacity-50 mb-4 mix-blend-screen" />
              <p className="text-muted-foreground">Тренировок ещё нет. Пора начинать!</p>
            </Card>
          ) : (
            recentWorkouts?.map((workout) => (
              <Card key={workout.id} className="p-5 flex flex-col justify-between hover:border-primary/50 transition-colors cursor-pointer group" onClick={() => setLocation("/history")}>
                <div>
                  <h3 className="font-bold text-lg group-hover:text-primary transition-colors">{workout.name}</h3>
                  <p className="text-sm text-muted-foreground">{new Date(workout.startedAt).toLocaleDateString("ru-RU")}</p>
                </div>
                <div className="mt-4 flex gap-4 text-sm font-medium">
                  <div><span className="text-muted-foreground">Объём: </span>{workout.totalVolume} кг</div>
                  <div><span className="text-muted-foreground">Подходы: </span>{workout.totalSets}</div>
                </div>
              </Card>
            ))
          )}
        </div>
      </section>
    </motion.div>
  );
}

function StatCard({ title, value, suffix, icon: Icon, iconColor = "text-primary", loading }: any) {
  return (
    <Card className="p-5 flex flex-col relative overflow-hidden group">
      <div className="absolute -right-4 -top-4 opacity-5 group-hover:opacity-10 transition-opacity">
        <Icon className="w-32 h-32" />
      </div>
      <div className="flex items-center gap-2 mb-2">
        <Icon className={`w-5 h-5 ${iconColor}`} />
        <span className="text-sm font-medium text-muted-foreground">{title}</span>
      </div>
      {loading ? (
        <div className="h-10 w-20 bg-secondary rounded mt-1 animate-pulse" />
      ) : (
        <div className="text-3xl font-display font-bold mt-1">
          {value} <span className="text-lg text-muted-foreground font-sans">{suffix}</span>
        </div>
      )}
    </Card>
  );
}
