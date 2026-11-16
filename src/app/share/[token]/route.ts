import { GetDatabaseByShareToken } from "@/backend/helper/ShareLinkHelper";
import { readFile } from "fs/promises";
import { NextRequest, NextResponse } from "next/server";

// Public read-only download of a database via its share link.
// The long random token in the url is the only credential.
export async function GET(req: NextRequest, context: { params: Promise<{ token: string }> }) {
    console.log("get /share/[token]");

    let { token } = await context.params;

    let database = await GetDatabaseByShareToken(token);
    if(!database)
        return NextResponse.json({success: false, message: "Link is invalid."}, {status: 404});

    let data: Buffer;
    try {
        data = await readFile(`./data/databases/${database.id}.epdb`);
    } catch {
        return NextResponse.json({success: false, message: "Link is invalid."}, {status: 404});
    }

    return new NextResponse(new Uint8Array(data), {
        headers: {
            'Content-Disposition': `attachment; filename="database.epdb"`,
            'Content-Type': 'application/octet-stream',
            'Content-Length': data.length.toString(),
            'Last-Modified': new Date(database.lastModified).toUTCString(),
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex, nofollow',
            'Referrer-Policy': 'no-referrer',
        },
    });
}
