import { z } from 'zod';

// ── Shared API Response Types ──

export interface ApiSuccessResponse<T = undefined> {
    status: 'success';
    data?: T;
    message?: string;
}

export interface ApiErrorResponse {
    status: 'error';
    message: string;
}

export type ApiResponse<T = undefined> = ApiSuccessResponse<T> | ApiErrorResponse;

// ── Zod Schemas ──

export const emailSchema = z.string().email('Invalid email format').max(255);

export const passwordSchema = z.string().min(6, 'Password must be at least 6 characters').max(128);

export const registerSchema = z.object({
    name: z.string().min(1, 'Name is required').max(255),
    email: emailSchema,
    password: passwordSchema,
});

export const loginSchema = z.object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required').max(128),
});

export const verifyEmailSchema = z.object({
    email: emailSchema,
    code: z.string().length(6, 'Code must be 6 digits').regex(/^\d{6}$/, 'Code must be numeric'),
});

export const resendCodeSchema = z.object({
    email: emailSchema,
});

export const forgotPasswordSchema = z.object({
    email: emailSchema,
});

export const resetPasswordSchema = z.object({
    token: z.string().uuid('Invalid token format'),
    newPassword: passwordSchema,
});

export const changePasswordSchema = z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordSchema,
});

export const contactSchema = z.object({
    name: z.string().min(1, 'Name is required').max(255),
    email: emailSchema,
    message: z.string().min(1, 'Message is required').max(5000),
});

export const checkoutSchema = z.object({
    locale: z.enum(['pt', 'en']).default('pt'),
});

export const verifyPaymentSchema = z.object({
    session_id: z.string().min(1, 'session_id is required'),
});

export const downloadCountSchema = z.object({
    email: z.string().min(1),
    version: z.string().optional(),
});

export const adminLoginSchema = z.object({
    password: z.string().min(1, 'Password is required'),
});

export const adminUserPatchSchema = z.object({
    userId: z.number().int().positive(),
    paid: z.boolean(),
});
