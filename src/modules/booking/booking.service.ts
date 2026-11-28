import { EventRepository } from "../event/event.repository";
import { AppError } from "../../utils/AppError";
import { IBooking, IBookingWithEvent } from "./booking.interface";
import { BookingRepository } from "./booking.repository";
import { CreateBookingInput } from "./booking.validation";

const createBooking = async (payload: CreateBookingInput, userId: number): Promise<IBooking> => {
    const event = await EventRepository.findById(payload.event_id);

    if (!event) {
        throw new AppError(404, "Event not found");
    }

    if (event.organizer_id === userId) {
        throw new AppError(403, "You cannot book tickets for your own event");
    }

    if (event.date.getTime() <= Date.now()) {
        throw new AppError(400, "Cannot book tickets for an event that has already passed");
    }

    if (event.available_seats < payload.tickets_booked) {
        throw new AppError(400, "Insufficient available seats for this event");
    }

    const totalPrice = Number(event.price) * payload.tickets_booked;

    return BookingRepository.create(payload, userId, totalPrice);
};

const getMyBookings = async (userId: number): Promise<IBookingWithEvent[]> => {
    const rows = await BookingRepository.findByAttendee(userId);

    return rows.map((row) => ({
        id: row.id,
        event: {
            id: row.event_id,
            title: row.event_title,
            date: row.event_date,
            location: row.event_location,
        },
        tickets_booked: row.tickets_booked,
        total_price: row.total_price,
        status: row.status,
        created_at: row.created_at,
    }));
};

const cancelBooking = async (id: number, userId: number): Promise<IBooking> => {
    const booking = await BookingRepository.findById(id);

    if (!booking) {
        throw new AppError(404, "Booking not found");
    }

    if (booking.attendee_id !== userId) {
        throw new AppError(403, "You can only cancel your own bookings");
    }

    if (booking.status === "cancelled") {
        throw new AppError(409, "Booking is already cancelled");
    }

    const event = await EventRepository.findById(booking.event_id);

    if (!event) {
        throw new AppError(404, "Event not found");
    }

    if (event.date.getTime() <= Date.now()) {
        throw new AppError(400, "Cannot cancel a booking after the event has started");
    }

    return BookingRepository.cancel(booking);
};

export const BookingService = {
    createBooking,
    getMyBookings,
    cancelBooking,
};