import type { Request, Response } from "express";
import { BookingService } from "./booking.service";
import { sendResponse } from "../../utils/sendResponse";
import { parseId } from "../../utils/parseId";

const createBooking = async (req: Request, res: Response): Promise<void> => {
    const booking = await BookingService.createBooking(req.body, req.user!.id);

    sendResponse(res, {
        statusCode: 201,
        success: true,
        message: "Tickets booked successfully",
        data: booking,
    });
};

const getMyBookings = async (req: Request, res: Response): Promise<void> => {
    const bookings = await BookingService.getMyBookings(req.user!.id);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: "Bookings retrieved successfully",
        data: bookings,
    });
};

const cancelBooking = async (req: Request, res: Response): Promise<void> => {
    const id = parseId(req.params.id, "booking");
    const booking = await BookingService.cancelBooking(id, req.user!.id);

    sendResponse(res, {
        statusCode: 200,
        success: true,
        message: "Booking cancelled successfully",
        data: booking,
    });
};

export const BookingController = {
    createBooking,
    getMyBookings,
    cancelBooking,
};