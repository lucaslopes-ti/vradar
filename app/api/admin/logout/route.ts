import { NextResponse } from 'next/server';
import { ADMIN_COOKIE_NAME } from '@/lib/auth';

export async function POST() {
    const response = NextResponse.json({ status: 'success' });
    response.cookies.set(ADMIN_COOKIE_NAME, '', {
        maxAge: 0,
        httpOnly: true,
        path: '/',
    });
    return response;
}
