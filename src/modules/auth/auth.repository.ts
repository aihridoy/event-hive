import { DatabaseError } from "pg";
import { pool } from "../../config/db";
import { AppError } from "../../utils/AppError";
import { PublicUser, User } from "./auth.interface";
import { SignupInput } from "./auth.validation";

const findByEmail = async (email: string): Promise<User | undefined> => {
    const result = await pool.query<User>(`
        SELECT * FROM users WHERE email=$1
        `, [email]);

    return result.rows[0];
};

const create = async (user: SignupInput): Promise<PublicUser> => {
    try {
        const result = await pool.query<PublicUser>(
            `INSERT INTO users (name, email, password, role)
             VALUES ($1, $2, $3, $4)
             RETURNING id, name, email, role, created_at, updated_at`,
            [user.name, user.email, user.password, user.role],
        );

        return result.rows[0] as PublicUser;
    } catch (error) {
        if (error instanceof DatabaseError && error.code === "23505") {
            throw new AppError(409, "Email already registered");
        }

        throw error;
    }
};

export const AuthRepository = {
    findByEmail, create
};