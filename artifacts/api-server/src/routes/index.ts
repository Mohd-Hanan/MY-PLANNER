import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import tasksRouter from "./tasks";
import categoriesRouter from "./categories";
import schedulesRouter from "./schedules";
import dailyRouter from "./daily";
import reportsRouter from "./reports";
import dashboardRouter from "./dashboard";
import searchRouter from "./search";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/tasks", tasksRouter);
router.use("/categories", categoriesRouter);
router.use("/schedules", schedulesRouter);
router.use("/daily", dailyRouter);
router.use("/reports", reportsRouter);
router.use("/dashboard", dashboardRouter);
router.use("/search", searchRouter);

export default router;
