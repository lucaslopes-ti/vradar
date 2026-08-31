import {
    DEFAULT_DOWNLOAD_URL,
    GET,
    getDownloadFileName,
    getDownloadUrl,
    parseVersionFromUrl,
} from '@/app/api/version/route';

describe('getDownloadFileName', () => {
    it('should extract the file name from a blob URL', () => {
        expect(
            getDownloadFileName('https://k5tneyoobnepgazv.public.blob.vercel-storage.com/VRadar1.7_Setup.zip')
        ).toBe('VRadar1.7_Setup.zip');
    });

    it('should ignore query strings', () => {
        expect(getDownloadFileName('https://example.com/VRadar1.7_Setup.zip?t=123')).toBe('VRadar1.7_Setup.zip');
    });

    it('should fall back to a generic name for malformed URLs', () => {
        expect(getDownloadFileName('not-a-url')).toBe('VRadar_Setup.zip');
    });
});

describe('parseVersionFromUrl', () => {
    it('should parse 1.7 from the production URL', () => {
        expect(
            parseVersionFromUrl('https://k5tneyoobnepgazv.public.blob.vercel-storage.com/VRadar1.7_Setup.zip')
        ).toBe('1.7');
    });

    it('should parse 1.6 from the legacy fallback URL', () => {
        expect(parseVersionFromUrl(DEFAULT_DOWNLOAD_URL)).toBe('1.6');
    });

    it('should return null when the file name has no version', () => {
        expect(parseVersionFromUrl('https://example.com/setup.zip')).toBeNull();
    });

    it('should return null for malformed URLs', () => {
        expect(parseVersionFromUrl('not-a-url')).toBeNull();
    });
});

describe('getDownloadUrl', () => {
    const original = process.env.VRADAR_DOWNLOAD_URL;

    afterEach(() => {
        if (original === undefined) {
            delete process.env.VRADAR_DOWNLOAD_URL;
        } else {
            process.env.VRADAR_DOWNLOAD_URL = original;
        }
    });

    it('should use the configured URL when set', () => {
        process.env.VRADAR_DOWNLOAD_URL = 'https://example.com/VRadar1.7_Setup.zip';
        expect(getDownloadUrl()).toBe('https://example.com/VRadar1.7_Setup.zip');
    });

    it('should fall back to the legacy 1.6 URL when unset', () => {
        delete process.env.VRADAR_DOWNLOAD_URL;
        expect(getDownloadUrl()).toBe(DEFAULT_DOWNLOAD_URL);
    });
});

describe('GET /api/version', () => {
    const original = process.env.VRADAR_DOWNLOAD_URL;

    afterEach(() => {
        if (original === undefined) {
            delete process.env.VRADAR_DOWNLOAD_URL;
        } else {
            process.env.VRADAR_DOWNLOAD_URL = original;
        }
    });

    it('should announce exactly the version of the configured download file', async () => {
        process.env.VRADAR_DOWNLOAD_URL = 'https://k5tneyoobnepgazv.public.blob.vercel-storage.com/VRadar1.7_Setup.zip';
        const response = await GET();
        expect(response.status).toBe(200);
        await expect(response.json()).resolves.toMatchObject({
            version: '1.7',
            url: '/api/download',
        });
    });

    it('should fall back to 1.6 when the URL is unset', async () => {
        delete process.env.VRADAR_DOWNLOAD_URL;
        const response = await GET();
        expect(response.status).toBe(200);
        await expect(response.json()).resolves.toMatchObject({
            version: '1.6',
            url: '/api/download',
        });
    });
});