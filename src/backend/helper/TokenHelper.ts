import { randomInt } from "crypto";

const TOKEN_LENGTH = 30;
const TOKEN_PATTERN = /^[A-Za-z0-9]{30}$/;

export const SHARE_TOKEN_LENGTH = 64;
const SHARE_TOKEN_PATTERN = /^[A-Za-z0-9]{64}$/;

export function GenerateRandomToken(length: number = TOKEN_LENGTH): string {
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    const charactersLength = characters.length;
    for (let i = 0; i < length; i++) {
        result += characters.charAt(randomInt(charactersLength));
    }
    return result;
}

// Session tokens, access tokens and database IDs are used as file names.
// Everything that reaches a file path has to pass this check first.
export function IsValidToken(token: unknown): token is string {
    return typeof token === "string" && TOKEN_PATTERN.test(token);
}

// Share links are longer than the other tokens because they are the only
// credential of a public url.
export function IsValidShareToken(token: unknown): token is string {
    return typeof token === "string" && SHARE_TOKEN_PATTERN.test(token);
}
