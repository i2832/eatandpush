import { motion } from "framer-motion";
import { BarChart, Bar, XAxis, Tooltip as RechartsTooltip, ResponsiveContainer, LineChart, Line, YAxis, CartesianGrid } from "recharts";
import { Card } from "@/components/ui";
import { useGetStatisticsOverview } from "@workspace/api-client-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

export default function Statistics() {
  const { data: stats, isLoading } = useGetStatisticsOverview();

  const volumeData = stats?.weeklyVolumeHistory?.map(w => ({
    name: format(new Date(w.weekStart), 'd MMM', { locale: ru }),
    volume: Math.round(w.totalVolume),
  })) || [];

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-display font-bold">Статистика</h1>
      </div>

      {isLoading ? (
        <div className="h-96 bg-secondary/50 rounded-2xl animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6">
            <h3 className="font-bold mb-6">Недельный объём (кг)</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={volumeData}>
                  <XAxis dataKey="name" stroke="#666" fontSize={12} tickLine={false} axisLine={false} />
                  <RechartsTooltip 
                    cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                    contentStyle={{ backgroundColor: '#1A1B23', border: '1px solid #333', borderRadius: '8px', color: '#fff' }}
                    itemStyle={{ color: '#CCFF00', fontWeight: 'bold' }}
                    formatter={(value: any) => [`${value} кг`, 'Объём']}
                  />
                  <Bar dataKey="volume" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="font-bold mb-6">Общая статистика</h3>
            <div className="space-y-6">
              <div className="flex justify-between items-center pb-4 border-b border-white/5">
                <span className="text-muted-foreground">Всего тренировок</span>
                <span className="font-mono font-bold text-xl">{stats?.totalWorkouts}</span>
              </div>
              <div className="flex justify-between items-center pb-4 border-b border-white/5">
                <span className="text-muted-foreground">Средняя длительность</span>
                <span className="font-mono font-bold text-xl">{Math.round(stats?.averageWorkoutDurationMinutes ?? 0)} мин</span>
              </div>
              <div className="flex justify-between items-center pb-4 border-b border-white/5">
                <span className="text-muted-foreground">Серия тренировок</span>
                <span className="font-mono font-bold text-xl text-primary">{stats?.currentStreak} дн.</span>
              </div>
              <div className="flex justify-between items-center pb-4 border-b border-white/5">
                <span className="text-muted-foreground">Лучшая серия</span>
                <span className="font-mono font-bold text-xl text-orange-500">{stats?.longestStreak} дн.</span>
              </div>
              <div className="flex justify-between items-center pb-4 border-b border-white/5">
                <span className="text-muted-foreground">Всего подходов</span>
                <span className="font-mono font-bold text-xl">{stats?.totalSets}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Самая тренируемая группа</span>
                <span className="font-bold text-primary uppercase text-sm tracking-wider bg-primary/10 px-3 py-1 rounded-full">
                  {stats?.mostTrainedMuscle || "—"}
                </span>
              </div>
            </div>
          </Card>
        </div>
      )}
    </motion.div>
  );
}
