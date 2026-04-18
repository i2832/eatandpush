import { Link, useLocation } from "wouter";
import { Home, Dumbbell, History, Calendar, Activity } from "lucide-react";
import { cn } from "@/lib/utils";
import { useWorkoutSession } from "@/hooks/use-workout-session";

const NAV_ITEMS = [
  { href: "/", label: "Главная", icon: Home },
  { href: "/workout/active", label: "Тренировка", icon: Activity },
  { href: "/exercises", label: "Упражнения", icon: Dumbbell },
  { href: "/history", label: "История", icon: History },
  { href: "/plans", label: "Планы", icon: Calendar },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { state } = useWorkoutSession();

  return (
    <div className="flex min-h-screen flex-col md:flex-row bg-background">
      {/* Sidebar for Desktop */}
      <aside className="hidden md:flex w-64 flex-col border-r border-white/5 bg-card/50 backdrop-blur-xl">
        <div className="flex h-20 items-center px-6 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/20 text-primary">
              <Dumbbell className="h-6 w-6" />
            </div>
            <span className="font-display text-xl font-bold text-gradient">ЕШЬ И <span className="text-primary">ЖМИ</span></span>
          </div>
        </div>
        <nav className="flex-1 space-y-2 p-4">
          {NAV_ITEMS.map((item) => {
            const isActive = location === item.href || (item.href === "/history" && location === "/statistics");
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <Icon className="h-5 w-5" />
                {item.label}
                {item.href === "/workout/active" && state.isActive && (
                  <span className="ml-auto flex h-2 w-2 rounded-full bg-primary shadow-[0_0_8px_rgba(204,255,0,0.8)] animate-pulse" />
                )}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 pb-20 md:pb-0 overflow-y-auto">
        <div className="mx-auto max-w-5xl p-4 md:p-8 lg:p-10">
          {children}
        </div>
      </main>

      {/* Bottom Nav for Mobile */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-white/5 bg-card/80 backdrop-blur-xl pb-safe pt-2 md:hidden">
        {NAV_ITEMS.map((item) => {
          const isActive = location === item.href || (item.href === "/history" && location === "/statistics");
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-1 p-3 text-xs font-medium transition-colors relative",
                isActive ? "text-primary" : "text-muted-foreground"
              )}
            >
              <Icon className="h-6 w-6" />
              <span className="sr-only">{item.label}</span>
              {item.href === "/workout/active" && state.isActive && (
                <span className="absolute top-2 right-2 flex h-2 w-2 rounded-full bg-primary shadow-[0_0_8px_rgba(204,255,0,0.8)] animate-pulse" />
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
