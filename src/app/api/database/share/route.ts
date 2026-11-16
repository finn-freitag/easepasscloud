import { GetDatabase } from "@/backend/helper/DatabaseHelper";
import { getServerConfig } from "@/backend/helper/ServerConfigHelper";
import { CheckSessionToken, GetSessionInfo } from "@/backend/helper/SessionHelper";
import { CreateShareLink, RevokeShareLink } from "@/backend/helper/ShareLinkHelper";
import { GetUserByUsername } from "@/backend/helper/UserHelpers";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest){
    console.log("post /api/database/share");

    let body = await req.json() as { databaseId: string, sessionToken: string, action: "create"|"revoke" };

    if(!body.databaseId || !body.sessionToken || (body.action !== "create" && body.action !== "revoke"))
        return NextResponse.json({success: false, message: "Missing parameters."}, {status: 400});

    if(!(await CheckSessionToken(body.sessionToken)))
        return NextResponse.json({success: false, message: "Invalid session token."}, {status: 401});

    let info = await GetSessionInfo(body.sessionToken);
    if(!info)
        return NextResponse.json({success: false, message: "Session not found."}, {status: 401});

    let user = await GetUserByUsername(info.username);
    if(!user)
        return NextResponse.json({success: false, message: "User not found."}, {status: 404});

    let database = await GetDatabase(body.databaseId);
    if(!database)
        return NextResponse.json({success: false, message: "Database not found."}, {status: 404});

    if(!user.admin && !user.databaseIDs.includes(database.id))
        return NextResponse.json({success: false, message: "Insufficient permissions."}, {status: 403});

    if(body.action === "revoke") {
        await RevokeShareLink(database);
        return NextResponse.json({success: true});
    }

    let shareToken = await CreateShareLink(database);
    let host = (await getServerConfig()).serverAddress;

    return NextResponse.json({success: true, shareToken: shareToken, url: `${host}/share/${shareToken}`});
}
