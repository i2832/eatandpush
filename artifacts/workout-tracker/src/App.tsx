import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Layout } from "@/components/layout";

// Pages
import Dashboard from "@/pages/dashboard";
import ActiveWorkout from "@/pages/active-workout";
import Exercises from "@/pages/exercises";
import History from "@/pages/history";
import Plans from "@/pages/plans";
import Statistics from "@/pages/statistics";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/workout/active" component={ActiveWorkout} />
        <Route path="/exercises" component={Exercises} />
        <Route path="/history" component={History} />
        <Route path="/plans" component={Plans} />
        <Route path="/statistics" component={Statistics} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <Router />
      </WouterRouter>
      {/* Fallback empty divs to satisfy existing tooltips if any are deeply nested */}
      <div id="toast-container" className="fixed top-4 right-4 z-50 flex flex-col gap-2"></div>
    </QueryClientProvider>
  );
}

export default App;
