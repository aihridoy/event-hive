import { Router } from "express";
import { auth } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validate.middleware";
import { BookingController } from "./booking.controller";
import { createBookingSchema } from "./booking.validation";

const router = Router();

router.post("/", auth(), validate(createBookingSchema), BookingController.createBooking);
router.get("/", auth(), BookingController.getMyBookings);
router.patch("/:id/cancel", auth(), BookingController.cancelBooking);

export const BookingRoutes = router;