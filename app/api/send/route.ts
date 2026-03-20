import { NextResponse } from 'next/server';
import { getResend, EMAIL_FROM } from '@/lib/email';
import { contactSchema } from '@/lib/api-types';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const result = contactSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { status: 'error', message: result.error.issues[0].message },
        { status: 400 }
      );
    }

    const { name, email, message } = result.data;

    const resend = getResend();
    const data = await resend.emails.send({
      from: EMAIL_FROM,
      to: ['vradar.oficial@gmail.com'],
      subject: `New Contact from ${name}`,
      text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
      replyTo: email,
    });

    return NextResponse.json(data);
  } catch (error) {
    console.error('Email sending error:', error);
    return NextResponse.json({ error: 'Failed to send email' }, { status: 500 });
  }
}
