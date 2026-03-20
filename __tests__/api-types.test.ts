import {
    registerSchema,
    loginSchema,
    verifyEmailSchema,
    resetPasswordSchema,
    contactSchema,
    changePasswordSchema,
    adminUserPatchSchema,
} from '@/lib/api-types';

describe('registerSchema', () => {
    it('should accept valid input', () => {
        const result = registerSchema.safeParse({
            name: 'John',
            email: 'john@example.com',
            password: 'abc123',
        });
        expect(result.success).toBe(true);
    });

    it('should reject missing name', () => {
        const result = registerSchema.safeParse({
            email: 'john@example.com',
            password: 'abc123',
        });
        expect(result.success).toBe(false);
    });

    it('should reject invalid email', () => {
        const result = registerSchema.safeParse({
            name: 'John',
            email: 'not-an-email',
            password: 'abc123',
        });
        expect(result.success).toBe(false);
    });

    it('should reject short password', () => {
        const result = registerSchema.safeParse({
            name: 'John',
            email: 'john@example.com',
            password: '12345',
        });
        expect(result.success).toBe(false);
    });
});

describe('loginSchema', () => {
    it('should accept valid input', () => {
        const result = loginSchema.safeParse({
            email: 'user@test.com',
            password: '123456',
        });
        expect(result.success).toBe(true);
    });

    it('should reject empty password', () => {
        const result = loginSchema.safeParse({
            email: 'user@test.com',
            password: '',
        });
        expect(result.success).toBe(false);
    });
});

describe('verifyEmailSchema', () => {
    it('should accept valid 6-digit code', () => {
        const result = verifyEmailSchema.safeParse({
            email: 'user@test.com',
            code: '123456',
        });
        expect(result.success).toBe(true);
    });

    it('should reject non-numeric code', () => {
        const result = verifyEmailSchema.safeParse({
            email: 'user@test.com',
            code: 'abcdef',
        });
        expect(result.success).toBe(false);
    });

    it('should reject code with wrong length', () => {
        const result = verifyEmailSchema.safeParse({
            email: 'user@test.com',
            code: '12345',
        });
        expect(result.success).toBe(false);
    });
});

describe('resetPasswordSchema', () => {
    it('should accept valid UUID token and password', () => {
        const result = resetPasswordSchema.safeParse({
            token: '550e8400-e29b-41d4-a716-446655440000',
            newPassword: 'newpass123',
        });
        expect(result.success).toBe(true);
    });

    it('should reject non-UUID token', () => {
        const result = resetPasswordSchema.safeParse({
            token: 'not-a-uuid',
            newPassword: 'newpass123',
        });
        expect(result.success).toBe(false);
    });
});

describe('contactSchema', () => {
    it('should accept valid contact form', () => {
        const result = contactSchema.safeParse({
            name: 'User',
            email: 'user@test.com',
            message: 'Hello there',
        });
        expect(result.success).toBe(true);
    });

    it('should reject empty message', () => {
        const result = contactSchema.safeParse({
            name: 'User',
            email: 'user@test.com',
            message: '',
        });
        expect(result.success).toBe(false);
    });
});

describe('changePasswordSchema', () => {
    it('should accept valid password change', () => {
        const result = changePasswordSchema.safeParse({
            currentPassword: 'oldpass',
            newPassword: 'newpass123',
        });
        expect(result.success).toBe(true);
    });

    it('should reject short new password', () => {
        const result = changePasswordSchema.safeParse({
            currentPassword: 'oldpass',
            newPassword: '123',
        });
        expect(result.success).toBe(false);
    });
});

describe('adminUserPatchSchema', () => {
    it('should accept valid user patch', () => {
        const result = adminUserPatchSchema.safeParse({
            userId: 1,
            paid: true,
        });
        expect(result.success).toBe(true);
    });

    it('should reject negative userId', () => {
        const result = adminUserPatchSchema.safeParse({
            userId: -1,
            paid: true,
        });
        expect(result.success).toBe(false);
    });

    it('should reject non-boolean paid', () => {
        const result = adminUserPatchSchema.safeParse({
            userId: 1,
            paid: 'yes',
        });
        expect(result.success).toBe(false);
    });
});
