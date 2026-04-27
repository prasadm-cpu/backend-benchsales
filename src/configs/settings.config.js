import { env } from "./env.config.js";

const cookieOptions = {
    httpOnly: true,
    secure: env.production,
    sameSite: 'Strict',
    secure: true,
    sameSite: 'None',
    maxAge: 60 * 60 * 1000 * 24
}

export { cookieOptions };