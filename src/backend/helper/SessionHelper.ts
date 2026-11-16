import { readdir, readFile, unlink, writeFile } from "fs/promises";
import { GenerateRandomToken, IsValidToken } from "./TokenHelper";
import { getServerConfig } from "./ServerConfigHelper";
import { existsSync } from "fs";
import { Session } from "../models/Session";
import { getDefaultSessionTimeoutHours } from "../DefaultValues";

export async function CreateSessionToken(username: string): Promise<string> {
    let token = GenerateRandomToken();
    while(existsSync(`./data/sessiontokens/${token}.json`))
        token = GenerateRandomToken();
    await writeFile(`./data/sessiontokens/${token}.json`, JSON.stringify({ created: new Date(), username: username }), { encoding: "utf-8" });
    return token;
}

export async function InvalidateSessionToken(token: string) {
    if(!IsValidToken(token))
        return;
    try{
        await unlink(`./data/sessiontokens/${token}.json`);
    }catch{}
}

export async function CheckSessionToken(token: string): Promise<boolean> {
    if(!IsValidToken(token))
        return false;
    try {
        let d = JSON.parse(await readFile(`./data/sessiontokens/${token}.json`, { encoding: "utf-8" }));
        if(!d.created)
            return false;
        let createdDate = new Date(d.created);
        let currentDate = new Date();
        let diff = (currentDate.getTime() - createdDate.getTime()) / (1000 * 60 * 60);
        return diff <= ((await getServerConfig()).sessionTimeoutHours ?? getDefaultSessionTimeoutHours());
    } catch {
        return false;
    }
}

export async function GetSessionInfo(token: string): Promise<Session | null> {
    if(!IsValidToken(token))
        return null;
    try {
        let d = JSON.parse(await readFile(`./data/sessiontokens/${token}.json`, { encoding: "utf-8" }));
        return { username: d.username, created: new Date(d.created) };
    } catch {
        return null;
    }
}

export async function GetSessionOfUser(username: string): Promise<Session[]> {
    let sessions: Session[] = [];
    let sessionFiles = await readdir("./data/sessiontokens/");
    for (let sessionFile of sessionFiles) {
        let token = sessionFile.replace(".json", "");
        let sessionInfo = await GetSessionInfo(token);
        if (sessionInfo && sessionInfo.username === username) {
            sessions.push(sessionInfo);
        }
    }
    return sessions;
}

export async function InvalidateSessionsOfUser(username: string) {
    let sessionFiles = await readdir("./data/sessiontokens/");
    for (const sessionFile of sessionFiles) {
        let token = sessionFile.replace(".json", "");
        let sessionInfo = await GetSessionInfo(token);
        if (sessionInfo && sessionInfo.username === username) {
            await InvalidateSessionToken(token);
        }
    }
}

export async function RemoveAllExpiredSessionTokens() {
    let sessions = await readdir("./data/sessiontokens/");
    for (const sessionFile of sessions) {
        let token = sessionFile.replace(".json", "");
        let valid = await CheckSessionToken(token);
        if (!valid) {
            await InvalidateSessionToken(token);
        }
    }
}

export async function GetAllActiveSessions(): Promise<{ token: string, session: Session }[]> {
    let activeSessions: { token: string, session: Session }[] = [];
    let sessionFiles = await readdir("./data/sessiontokens/");
    for (let sessionFile of sessionFiles) {
        let token = sessionFile.replace(".json", "");
        let valid = await CheckSessionToken(token);
        if (valid) {
            let sessionInfo = await GetSessionInfo(token);
            if (sessionInfo) {
                activeSessions.push({ token: token, session: sessionInfo });
            }
        }
    }
    return activeSessions;
}
