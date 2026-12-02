import type { PoolClient } from "pg";
import { pool } from "../../config/db";
import { AppError } from "../../utils/AppError";
import type { EventOrganizer, IEvent } from "./event.interface";
import type { CreateEventInput, UpdateEventInput } from "./event.validation";

const UPDATABLE_COLUMNS = ["title", "description", "category", "date", "location", "total_seats", "price"] as const;

const escapeLike = (value: string): string => value.replace(/[\\%_]/g, "\\$&");

const create = async (payload: CreateEventInput, organizerId: number): Promise<IEvent> => {
    const result = await pool.query<IEvent>(
        `INSERT INTO events (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [
            payload.title,
            payload.description,
            payload.category,
            payload.date,
            payload.location,
            payload.total_seats,
            payload.total_seats,
            payload.price,
            organizerId,
        ],
    );

    return result.rows[0] as IEvent;
};

const findAll = async (search: string): Promise<IEvent[]> => {
    const result = await pool.query<IEvent>(
        `SELECT * FROM events
         WHERE title ILIKE $1 OR description ILIKE $1
         ORDER BY created_at DESC`,
        [`%${escapeLike(search)}%`],
    );

    return result.rows;
};

const findById = async (id: number): Promise<IEvent | undefined> => {
    const result = await pool.query<IEvent>(
        "SELECT * FROM events WHERE id = $1",
        [id],
    );

    return result.rows[0];
};

const findOrganizer = async (organizerId: number): Promise<EventOrganizer | undefined> => {
    const result = await pool.query<EventOrganizer>(
        "SELECT id, name, email FROM users WHERE id = $1",
        [organizerId],
    );

    return result.rows[0];
};

const lockById = async (client: PoolClient, id: number): Promise<boolean> => {
    const result = await client.query("SELECT id FROM events WHERE id = $1 FOR UPDATE", [id]);

    return result.rowCount === 1;
};

const countSoldTickets = async (client: PoolClient, eventId: number): Promise<number> => {
    const result = await client.query<{ sold: number }>(
        `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
         FROM bookings
         WHERE event_id = $1 AND status = 'confirmed'`,
        [eventId],
    );

    return result.rows[0]?.sold ?? 0;
};

const update = async (id: number, payload: UpdateEventInput): Promise<IEvent> => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        if (!(await lockById(client, id))) {
            throw new AppError(404, "Event not found");
        }

        const setClauses: string[] = [];
        const values: unknown[] = [];

        for (const column of UPDATABLE_COLUMNS) {
            const value = payload[column];

            if (value !== undefined) {
                values.push(value);
                setClauses.push(`${column} = $${values.length}`);
            }
        }

        if (payload.total_seats !== undefined) {
            const soldTickets = await countSoldTickets(client, id);

            if (payload.total_seats < soldTickets) {
                throw new AppError(400, `Total seats cannot be lower than tickets already sold (${soldTickets})`);
            }

            values.push(payload.total_seats - soldTickets);
            setClauses.push(`available_seats = $${values.length}`);
        }

        values.push(id);

        const result = await client.query<IEvent>(
            `UPDATE events SET ${setClauses.join(", ")} WHERE id = $${values.length} RETURNING *`,
            values,
        );

        await client.query("COMMIT");
        return result.rows[0] as IEvent;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const remove = async (id: number): Promise<void> => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        if (!(await lockById(client, id))) {
            throw new AppError(404, "Event not found");
        }

        const soldTickets = await countSoldTickets(client, id);

        if (soldTickets > 0) {
            throw new AppError(400, "Cannot delete an event that has confirmed bookings");
        }

        await client.query("DELETE FROM events WHERE id = $1", [id]);
        await client.query("COMMIT");
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const EventRepository = {
    create,
    findAll,
    findById,
    findOrganizer,
    update,
    remove,
};