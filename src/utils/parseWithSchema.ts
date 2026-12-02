import type { z } from "zod";
import { AppError } from "./AppError";

export const parseWithSchema = <T extends z.ZodType>(schema: T, data: unknown): z.output<T> => {
    const result = schema.safeParse(data);

    if (!result.success) {
        const errors = result.error.issues.map((issue) => ({
            field: issue.path.join(".") || "body",
            message: issue.message,
        }));

        throw new AppError(400, "Validation Error", errors);
    }

    return result.data;
};
