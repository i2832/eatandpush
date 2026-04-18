import { useState, useEffect, useCallback } from "react";
import { type Exercise } from "@workspace/api-client-react";

export interface PendingSet {
  id: string;
  setNumber: number;
  weight: number | '';
  reps: number | '';
  isWarmup: boolean;
  completed: boolean;
}

export interface WorkoutExerciseGroup {
  id: string;
  exercise: Exercise;
  sets: PendingSet[];
}

export interface WorkoutSessionState {
  isActive: boolean;
  name: string;
  startedAt: string | null;
  planId?: number | null;
  exercises: WorkoutExerciseGroup[];
  globalRestDuration: number; // seconds — applied to all exercises
  restTimer: {
    active: boolean;
    timeLeft: number;
    initialDuration: number;
  };
}

const STORAGE_KEY = "workout_tracker_active_session";

const defaultState: WorkoutSessionState = {
  isActive: false,
  name: "Quick Workout",
  startedAt: null,
  exercises: [],
  globalRestDuration: 90,
  restTimer: {
    active: false,
    timeLeft: 0,
    initialDuration: 90,
  }
};

export function useWorkoutSession() {
  const [state, setState] = useState<WorkoutSessionState>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        // migrate old sessions without globalRestDuration
        if (parsed.globalRestDuration === undefined) {
          parsed.globalRestDuration = parsed.restTimer?.initialDuration ?? 90;
        }
        return parsed;
      }
    } catch (e) {
      console.error("Failed to load session", e);
    }
    return defaultState;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  // Rest Timer Tick
  useEffect(() => {
    if (!state.restTimer.active || state.restTimer.timeLeft <= 0) return;
    const interval = setInterval(() => {
      setState(s => ({
        ...s,
        restTimer: {
          ...s.restTimer,
          timeLeft: s.restTimer.timeLeft - 1,
          active: s.restTimer.timeLeft - 1 > 0
        }
      }));
    }, 1000);
    return () => clearInterval(interval);
  }, [state.restTimer.active, state.restTimer.timeLeft]);

  const startWorkout = useCallback((name: string, planId?: number, initialExercises?: WorkoutExerciseGroup[]) => {
    setState({
      isActive: true,
      name,
      startedAt: new Date().toISOString(),
      planId,
      exercises: initialExercises ?? [],
      globalRestDuration: 90,
      restTimer: { active: false, timeLeft: 0, initialDuration: 90 }
    });
  }, []);

  const moveExerciseUp = useCallback((groupId: string) => {
    setState(s => {
      const idx = s.exercises.findIndex(g => g.id === groupId);
      if (idx <= 0) return s;
      const arr = [...s.exercises];
      [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
      return { ...s, exercises: arr };
    });
  }, []);

  const moveExerciseDown = useCallback((groupId: string) => {
    setState(s => {
      const idx = s.exercises.findIndex(g => g.id === groupId);
      if (idx < 0 || idx >= s.exercises.length - 1) return s;
      const arr = [...s.exercises];
      [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
      return { ...s, exercises: arr };
    });
  }, []);

  const setGlobalRestDuration = useCallback((seconds: number) => {
    setState(s => ({
      ...s,
      globalRestDuration: seconds,
      restTimer: { ...s.restTimer, initialDuration: seconds }
    }));
  }, []);

  const addExercise = useCallback((exercise: Exercise) => {
    setState(s => ({
      ...s,
      exercises: [
        ...s.exercises,
        {
          id: crypto.randomUUID(),
          exercise,
          sets: [{ id: crypto.randomUUID(), setNumber: 1, weight: '', reps: '', isWarmup: false, completed: false }]
        }
      ]
    }));
  }, []);

  const replaceExercise = useCallback((groupId: string, newExercise: Exercise) => {
    setState(s => ({
      ...s,
      exercises: s.exercises.map(g => g.id === groupId ? { ...g, exercise: newExercise } : g)
    }));
  }, []);

  const addSet = useCallback((groupId: string) => {
    setState(s => ({
      ...s,
      exercises: s.exercises.map(g => {
        if (g.id !== groupId) return g;
        const lastSet = g.sets[g.sets.length - 1];
        return {
          ...g,
          sets: [...g.sets, {
            id: crypto.randomUUID(),
            setNumber: g.sets.length + 1,
            weight: lastSet ? lastSet.weight : '',
            reps: lastSet ? lastSet.reps : '',
            isWarmup: false,
            completed: false
          }]
        };
      })
    }));
  }, []);

  const updateSet = useCallback((groupId: string, setId: string, updates: Partial<PendingSet>) => {
    setState(s => {
      let timerTriggered = false;
      const newExercises = s.exercises.map(g => {
        if (g.id !== groupId) return g;
        return {
          ...g,
          sets: g.sets.map(set => {
            if (set.id !== setId) return set;
            if (updates.completed && !set.completed) timerTriggered = true;
            return { ...set, ...updates };
          })
        };
      });

      return {
        ...s,
        exercises: newExercises,
        restTimer: timerTriggered
          ? { initialDuration: s.globalRestDuration, timeLeft: s.globalRestDuration, active: true }
          : s.restTimer
      };
    });
  }, []);

  const removeSet = useCallback((groupId: string, setId: string) => {
    setState(s => ({
      ...s,
      exercises: s.exercises.map(g => {
        if (g.id !== groupId) return g;
        const newSets = g.sets.filter(set => set.id !== setId).map((set, i) => ({ ...set, setNumber: i + 1 }));
        return { ...g, sets: newSets };
      })
    }));
  }, []);

  const removeExercise = useCallback((groupId: string) => {
    setState(s => ({ ...s, exercises: s.exercises.filter(g => g.id !== groupId) }));
  }, []);

  const setRestDuration = useCallback((seconds: number) => {
    setState(s => ({ ...s, restTimer: { ...s.restTimer, initialDuration: seconds, timeLeft: seconds, active: true } }));
  }, []);

  const stopRest = useCallback(() => {
    setState(s => ({ ...s, restTimer: { ...s.restTimer, active: false, timeLeft: 0 } }));
  }, []);

  const endWorkout = useCallback(() => {
    const finalState = { ...state };
    setState(defaultState);
    return finalState;
  }, [state]);

  return {
    state,
    startWorkout,
    addExercise,
    replaceExercise,
    addSet,
    updateSet,
    removeSet,
    removeExercise,
    moveExerciseUp,
    moveExerciseDown,
    setRestDuration,
    setGlobalRestDuration,
    stopRest,
    endWorkout
  };
}
