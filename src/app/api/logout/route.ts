import { InvalidateSessionToken } from "@/backend/helper/SessionHelper";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest){
    console.log("post /api/logout");

    let body = await req.json();
    let sessionToken = body.sessionToken;
    await InvalidateSessionToken(sessionToken);

    return NextResponse.json({ success: true });
}