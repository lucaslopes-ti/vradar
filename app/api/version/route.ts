import { NextResponse } from 'next/server';

export async function GET() {
    return NextResponse.json({
        version: '1.0',
        url: 'https://www.vradar.com.br/download/VRadar_Setup.exe',
        mandatory: false
    });
}
