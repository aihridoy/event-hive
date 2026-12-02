import { pool } from "../../config/db";
import { AppError } from "../../utils/AppError";
import { BookingWithEventRow, IBooking } from "./booking.interface";
import { CreateBookingInput } from "./booking.validation";

const create = async (payload: CreateBookingInput, attendeeId: number): Promise<IBooking> => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const seatResult = await client.query<{ price: string }>(
            `UPDATE events SET available_seats = available_seats - $1
             WHERE id = $2 AND available_seats >= $1
             RETURNING price`,
            [payload.tickets_booked, payload.event_id],
        );

        const event = seatResult.rows[0];

        if (!event) {
            const existing = await client.query("SELECT id FROM events WHERE id = $1", [payload.event_id]);

            if (existing.rowCount === 0) {
                throw new AppError(404, "Event not found");
            }

            throw new AppError(400, "Insufficient available seats for this event");
        }

        const result = await client.query<IBooking>(
            `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price)
             VALUES ($1, $2, $3, $4::numeric * $3::int)
             RETURNING *`,
            [payload.event_id, attendeeId, payload.tickets_booked, event.price],
        );

        await client.query("COMMIT");
        return result.rows[0] as IBooking;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    }
    finally {
        client.release();
    }
};

const findByAttendee = async (attendeeId: number): Promise<BookingWithEventRow[]> => {
    const result = await pool.query<BookingWithEventRow>(
        `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
                e.id AS event_id, e.title AS event_title, e.date AS event_date, e.location AS event_location
         FROM bookings b
         JOIN events e ON e.id = b.event_id
         WHERE b.attendee_id = $1
         ORDER BY b.created_at DESC`,
        [attendeeId],
    );

    return result.rows;
};

const findById = async (id: number): Promise<IBooking | undefined> => {
    const result = await pool.query<IBooking>("SELECT * FROM bookings WHERE id = $1", [id]);

    return result.rows[0];
};

const cancel = async (booking: IBooking): Promise<IBooking> => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const result = await client.query<IBooking>(
            "UPDATE bookings SET status = 'cancelled' WHERE id = $1 AND status = 'confirmed' RETURNING *",
            [booking.id],
        );

        if (result.rowCount === 0) {
            throw new AppError(409, "Booking is already cancelled");
        }

        await client.query(
            "UPDATE events SET available_seats = available_seats + $1 WHERE id = $2",
            [booking.tickets_booked, booking.event_id],
        );

        await client.query("COMMIT");
        return result.rows[0] as IBooking;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const BookingRepository = {
    create,
    findByAttendee,
    findById,
    cancel
}

