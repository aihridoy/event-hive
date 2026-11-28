export type BookingStatus = "confirmed" | "cancelled";

export interface IBooking {
    id: number;
    event_id: number;
    attendee_id: number;
    tickets_booked: number;
    total_price: string;
    status: BookingStatus;
    created_at: Date;
    updated_at: Date;
}

export interface BookingEvent {
    id: number;
    title: string;
    date: Date;
    location: string;
}

export interface IBookingWithEvent {
    id: number;
    event: BookingEvent;
    tickets_booked: number;
    total_price: string;
    status: BookingStatus;
    created_at: Date;
}

export interface BookingWithEventRow {
    id: number;
    tickets_booked: number;
    total_price: string;
    status: BookingStatus;
    created_at: Date;
    event_id: number;
    event_title: string;
    event_date: Date;
    event_location: string;
}