import { GetAccessToken, SaveAccessToken } from "@/backend/helper/AccessTokenHelper";
import { CheckSessionToken, GetSessionInfo } from "@/backend/helper/SessionHelper";
import { GetUserByUsername } from "@/backend/helper/UserHelpers";
import { AccessToken } from "@/backend/models/AccessToken";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    console.log("post /api/accesstokens/edit");

    let body: { accessToken: AccessToken, sessionToken: string } = await req.json();

    if(!body.accessToken || !body.sessionToken)
        return NextResponse.json({ success: false, message: "Missing required fields." }, { status: 400 });

    if(!(await CheckSessionToken(body.sessionToken)))
        return NextResponse.json({ success: false, message: "Invalid session token." }, { status: 401 });

    let info = await GetSessionInfo(body.sessionToken);
    if(!info)
        return NextResponse.json({ success: false, message: "Invalid session token." }, { status: 401 });

    let user = await GetUserByUsername(info.username);
    if(!user)
        return NextResponse.json({ success: false, message: "User not found." }, { status: 404 });

    // Ownership is decided by the stored token, not by what the request claims.
    let existing = await GetAccessToken(body.accessToken.token);
    if(!existing)
        return NextResponse.json({ success: false, message: "Access token is invalid." }, { status: 400 });

    if(existing.userID !== user.username && !user.admin)
        return NextResponse.json({ success: false, message: "Insufficient permissions." }, { status: 403 });

    let expiresAt = existing.expiresAt;
    if(body.accessToken.expiresAt === null) {
        expiresAt = null;
    } else if(body.accessToken.expiresAt !== undefined) {
        let parsed = new Date(body.accessToken.expiresAt);
        if(isNaN(parsed.getTime()))
            return NextResponse.json({ success: false, message: "Invalid expiry date." }, { status: 400 });
        expiresAt = parsed;
    }

    // Only these fields are editable; owner and database stay as created.
    let updated: AccessToken = {
        token: existing.token,
        userID: existing.userID,
        databaseID: existing.databaseID,
        createdAt: existing.createdAt,
        expiresAt: expiresAt,
        enabled: typeof body.accessToken.enabled === "boolean" ? body.accessToken.enabled : existing.enabled,
        readonly: typeof body.accessToken.readonly === "boolean" ? body.accessToken.readonly : existing.readonly,
    };

    await SaveAccessToken(updated);

    return NextResponse.json({ success: true });
}
