import { AppError } from "../../utils/AppError";
import { parseWithSchema } from "../../utils/parseWithSchema";
import type { IEvent, IEventWithOrganizer } from "./event.interface";
import { EventRepository } from "./event.repository";
import { updateEventSchema, type CreateEventInput } from "./event.validation";

const createEvent = async (payload: CreateEventInput, organizerId: number): Promise<IEvent> => {
    return EventRepository.create(payload, organizerId);
};

const getAllEvents = async (search: string): Promise<IEvent[]> => {
    return EventRepository.findAll(search)
};

const getEventById = async (id: number): Promise<IEventWithOrganizer> => {
    const event = await EventRepository.findById(id);

    if (!event) {
        throw new AppError(404, "Event not found");
    }

    const organizer = await EventRepository.findOrganizer(event.organizer_id);

    if (!organizer) {
        throw new AppError(404, "Organizer not found");
    }

    const { created_at, updated_at, ...rest } = event;

    return { ...rest, organizer, created_at, updated_at };
};

const updateEvent = async (id: number, userId: number, body: unknown): Promise<IEvent> => {
    const event = await EventRepository.findById(id);

    if (!event) {
        throw new AppError(404, "Event not found");
    }

    if (event.organizer_id !== userId) {
        throw new AppError(403, "You can only update your own events");
    }

    const payload = parseWithSchema(updateEventSchema, body);

    return EventRepository.update(id, payload);
};

const deleteEvent = async (id: number, userId: number): Promise<void> => {
    const event = await EventRepository.findById(id);

    if (!event) {
        throw new AppError(404, "Event not found");
    }

    if (event.organizer_id !== userId) {
        throw new AppError(403, "You can only delete your own events");
    }

    await EventRepository.remove(id);
};

export const EventService = {
    createEvent,
    getAllEvents,
    getEventById,
    updateEvent,
    deleteEvent,
};