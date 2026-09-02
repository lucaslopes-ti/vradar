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

// ── Valorant rank enum ──
export const VALORANT_RANKS = [
    'Iron',
    'Bronze',
    'Silver',
    'Gold',
    'Platinum',
    'Diamond',
    'Ascendant',
    'Immortal',
    'Radiant',
] as const;

// ── Team registration ──
// A team has 1 captain + 4 starters + up to 2 reserves = 7 players max
export const teamPlayerSchema = z.object({
    full_name: z.string().min(1, 'Nome completo é obrigatório').max(255),
    valorant_nick: z.string().min(1, 'Nick no Valorant é obrigatório').max(64),
    riot_id: z.string().min(1, 'Riot ID é obrigatório').max(128),
    rank: z.enum(VALORANT_RANKS, { message: 'Rank inválido' }),
    role: z.enum(['captain', 'starter', 'reserve']),
    email: z.string().email('Email inválido'),
});

const httpsUrlSchema = z.string()
    .url()
    .refine((url) => {
        try {
            return new URL(url).protocol === 'https:';
        } catch {
            return false;
        }
    }, { message: 'URL deve ser HTTPS válida' });

export const teamRegisterSchema = z.object({
    team_name: z.string().min(2, 'Nome do time muito curto').max(64),
    team_tag: z.string().min(2, 'Tag muito curta').max(8).regex(/^[A-Za-z0-9]+$/, 'Tag só pode conter letras e números'),
    contact_email: z.string().email('Email inválido'),
    contact_whatsapp: z.string().min(1, 'WhatsApp é obrigatório').max(32),
    contact_discord: z.string().max(64).optional().or(z.literal('')),
    logo_url: httpsUrlSchema.optional().or(z.literal('')),
    locale: z.enum(['pt', 'en']).default('pt'),
    payLater: z.boolean().optional().default(false),
    players: z.array(teamPlayerSchema).min(5, 'Time precisa de no mínimo 5 jogadores').max(7, 'Time pode ter no máximo 7 jogadores'),
}).refine(
    (data) => data.players.filter(p => p.role === 'captain').length === 1,
    { message: 'Time deve ter exatamente 1 capitão', path: ['players'] }
).refine(
    (data) => data.players.filter(p => p.role === 'starter').length === 4,
    { message: 'Time deve ter exatamente 4 titulares', path: ['players'] }
).refine(
    (data) => data.players.filter(p => p.role === 'reserve').length <= 2,
    { message: 'Time pode ter no máximo 2 reservas', path: ['players'] }
);

export const championshipTeamStatusSchema = z.enum([
    'pending_payment',
    'pending_approval',
    'approved',
    'rejected',
    'disqualified',
]);

export const adminChampionshipTeamDecisionSchema = z.object({
    action: z.enum(['approve', 'reject', 'disqualify', 'reopen']),
    reason: z.string().max(500).optional(),
});

// ── Video Libras verification ──
export const videoUploadConsentSchema = z.object({
    player_id: z.number().int().positive(),
    consent_accepted: z.literal(true),
    consent_text_version: z.string().min(1),
    guardian_declaration: z.boolean().default(false),
    expected_size_bytes: z.number().int().min(1).max(50 * 1024 * 1024), // 50MB
    expected_duration_seconds: z.number().int().min(1).max(60), // 60s
    mime_type: z.literal('video/mp4'),
});

export const adminVideoDecisionSchema = z.object({
    action: z.enum(['approve', 'reject']),
    reason: z.string().max(500).optional(),
});

export type TeamVideoStatus = 'missing' | 'pending' | 'approved' | 'rejected' | 'deleted';
