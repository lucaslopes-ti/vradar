import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { downloadCountSchema } from '@/lib/api-types';

// Create table if it doesn't exist
async function ensureTable() {
    await sql`
        CREATE TABLE IF NOT EXISTS download_logs (
            id SERIAL PRIMARY KEY,
            user_email TEXT NOT NULL,
            version TEXT,
            downloaded_at TIMESTAMPTZ DEFAULT NOW()
        )
    `;
}

// GET - return total download count
export async function GET() {
    try {
        await ensureTable();
        const result = await sql`SELECT COUNT(*)::int AS count FROM download_logs`;
        return NextResponse.json({ count: result[0].count }, {
            headers: {
                'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=30',
            },
        });
    } catch (error) {
        console.error('Error fetching download count:', error);
        return NextResponse.json({ count: 0 });
    }
}

// POST - log a download
export async function POST(request: Request) {
    try {
        await ensureTable();
        const body = await request.json();
        const result = downloadCountSchema.safeParse(body);
        if (!result.success) {
            return NextResponse.json(
                { status: 'error', message: result.error.issues[0].message },
                { status: 400 }
            );
        }

        const { email, version } = result.data;

        await sql`
            INSERT INTO download_logs (user_email, version)
            VALUES (${email}, ${version})
        `;

        const countResult = await sql`SELECT COUNT(*)::int AS count FROM download_logs`;
        return NextResponse.json({ count: countResult[0].count });
    } catch (error) {
        console.error('Error logging download:', error);
        return NextResponse.json({ error: 'Failed to log download' }, { status: 500 });
    }
}
