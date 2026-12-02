import type { z } from "zod";
import type { NextFunction, Request, Response } from "express";
import { parseWithSchema } from "../utils/parseWithSchema";

export const validate = (schema: z.ZodType) => {
    return (req: Request, _res: Response, next: NextFunction): void => {
        req.body = parseWithSchema(schema, req.body);
        next();
    };
};
