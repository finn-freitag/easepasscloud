import { existsSync } from "fs";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import { Database } from "../models/Database";
import { GetDatabase, SaveDatabase } from "./DatabaseHelper";
import { GenerateRandomToken, IsValidShareToken, SHARE_TOKEN_LENGTH } from "./TokenHelper";

// A share link is a long random token that allows downloading one database
// read-only without any further authentication. The token is stored in the
// database metadata (to show it to the owner) and as a file in
// ./data/sharelinks (to find the database when the link is opened).

const SHARE_LINK_DIR = "./data/sharelinks";

type ShareLink = {
    databaseID: string;
    createdAt: Date;
}

function shareLinkPath(token: string): string {
    return `${SHARE_LINK_DIR}/${token}.json`;
}

export async function CreateShareLink(database: Database): Promise<string> {
    if(IsValidShareToken(database.shareToken) && existsSync(shareLinkPath(database.shareToken)))
        return database.shareToken;

    // Instances initialized before this feature existed do not have the directory yet.
    await mkdir(SHARE_LINK_DIR, { recursive: true });

    let token = GenerateRandomToken(SHARE_TOKEN_LENGTH);
    while(existsSync(shareLinkPath(token)))
        token = GenerateRandomToken(SHARE_TOKEN_LENGTH);

    let shareLink: ShareLink = { databaseID: database.id, createdAt: new Date() };
    await writeFile(shareLinkPath(token), JSON.stringify(shareLink), "utf-8");

    database.shareToken = token;
    await SaveDatabase(database);

    return token;
}

export async function RevokeShareLink(database: Database): Promise<void> {
    await DeleteShareLinkFile(database.shareToken);
    delete database.shareToken;
    await SaveDatabase(database);
}

export async function DeleteShareLinkFile(token: string|undefined): Promise<void> {
    if(!IsValidShareToken(token))
        return;
    await unlink(shareLinkPath(token)).catch(()=>{});
}

// Used when a database is deleted. Has to run before its metadata is removed.
export async function DeleteShareLinkOfDatabase(databaseID: string): Promise<void> {
    let database = await GetDatabase(databaseID);
    await DeleteShareLinkFile(database?.shareToken);
}

export async function GetDatabaseByShareToken(token: string): Promise<Database|null> {
    if(!IsValidShareToken(token))
        return null;
    try {
        let shareLink: ShareLink = JSON.parse(await readFile(shareLinkPath(token), "utf-8"));
        let database = await GetDatabase(shareLink.databaseID);
        // The metadata is the source of truth: a link that was revoked or replaced must not work.
        if(!database || database.shareToken !== token)
            return null;
        return database;
    } catch {
        return null;
    }
}
