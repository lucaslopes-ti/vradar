import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { sql } from '@/lib/db';

// The file URL from Vercel Blob - set this after uploading the file
const DOWNLOAD_FILE_URL = process.env.VRADAR_DOWNLOAD_URL || '/download/VRadar_Setup.zip';

export async function GET(request: NextRequest) {
    try {
        // Check for auth token
        const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;

        if (!token) {
            return NextResponse.json(
                { error: 'Não autorizado. Faça login primeiro.' },
                { status: 401 }
            );
        }

        // Verify token
        const payload = verifyToken(token);
        if (!payload) {
            return NextResponse.json(
                { error: 'Sessão expirada. Faça login novamente.' },
                { status: 401 }
            );
        }

        // Check if user has paid
        const result = await sql`
            SELECT paid FROM users WHERE id = ${payload.userId}
        `;

        const user = result[0];
        if (!user || !user.paid) {
            return NextResponse.json(
                { error: 'Pagamento não confirmado.' },
                { status: 403 }
            );
        }

        // Redirect to the download file
        return NextResponse.redirect(DOWNLOAD_FILE_URL);

    } catch (error) {
        console.error('Download error:', error);
        return NextResponse.json(
            { error: 'Erro ao processar download.' },
            { status: 500 }
        );
    }
}
