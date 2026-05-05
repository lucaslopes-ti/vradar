import { NextResponse } from 'next/server';

export async function GET() {
    return NextResponse.json({
        version: '1.6',
        url: '/api/download',
        mandatory: false
    }, {
        headers: {
            'Cache-Control': 'public, s-maxage=0, stale-while-revalidate=0',
        },
    });
}
