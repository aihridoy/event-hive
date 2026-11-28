import { Router } from "express";
import { AuthRoutes } from "../modules/auth/auth.route";
import { EventRoutes } from "../modules/event/event.route";
import { BookingRoutes } from "../modules/booking/booking.route";

export const apiRouter = Router();

apiRouter.use("/auth", AuthRoutes);
apiRouter.use("/events", EventRoutes);
apiRouter.use("/bookings", BookingRoutes);