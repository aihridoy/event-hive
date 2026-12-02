import { z } from "zod";

export const signupSchema = z.object({
    name: z.string({ error: "Name is required" }).trim().min(1, "Name is required"),
    email: z.email({ error: "Valid email is required" }).max(255, "Email must be at most 255 characters"),
    password: z.string({ error: "Password is required" }).min(1, "Password is required"),
    role: z.enum(["attendee", "organizer"], { error: "Role must be attendee or organizer" }).default("attendee"),
});

export const loginSchema = z.object({
    email: z.email({ error: "Valid email is required" }),
    password: z.string({ error: "Password is required" }).min(1, "Password is required"),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;