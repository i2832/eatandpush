import { Router, type IRouter } from "express";
import healthRouter from "./health";
import exercisesRouter from "./exercises";
import workoutsRouter from "./workouts";
import plansRouter from "./plans";
import statisticsRouter from "./statistics";

const router: IRouter = Router();

router.use(healthRouter);
router.use(exercisesRouter);
router.use(workoutsRouter);
router.use(plansRouter);
router.use(statisticsRouter);

export default router;
