'use client';

import { useRef, useState } from 'react';
import styles from './VideoUploader.module.css';

interface VideoUploaderProps {
    teamId: number;
    championshipId: number;
    playerId: number;
    playerName: string;
    locale: 'pt' | 'en';
    onSuccess: () => void;
    onClose: () => void;
    onProgress?: (percentage: number) => void;
}

const MAX_SIZE_BYTES = 50 * 1024 * 1024; // 50MB
const MAX_DURATION_SECONDS = 60;

// Base62 alphabet used by Vercel Blob's random suffix (matches server PATHNAME_REGEX).
const RANDOM_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

function randomBase62(length: number): string {
    let out = '';
    for (let i = 0; i < length; i++) {
        out += RANDOM_ALPHABET[Math.floor(Math.random() * RANDOM_ALPHABET.length)];
    }
    return out;
}

interface UploadErrorLike {
    message?: string;
    status?: number;
}

export default function VideoUploader({
    teamId,
    championshipId,
    playerId,
    playerName,
    locale,
    onSuccess,
    onClose,
    onProgress,
}: VideoUploaderProps) {
    const [file, setFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [fileError, setFileError] = useState<string | null>(null);
    const [consentAccepted, setConsentAccepted] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [duration, setDuration] = useState<number | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const t = (pt: string, en: string) => (locale === 'pt' ? pt : en);

    const resetFile = () => {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setFile(null);
        setPreviewUrl(null);
        setFileError(null);
        setDuration(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selected = e.target.files?.[0] ?? null;
        setFileError(null);
        setUploadError(null);
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
        setDuration(null);

        if (!selected) {
            setFile(null);
            return;
        }

        // Size check
        if (selected.size > MAX_SIZE_BYTES) {
            setFile(null);
            setFileError(t(
                `O vídeo deve ter no máximo 50MB. Seu arquivo tem ${(selected.size / (1024 * 1024)).toFixed(1)}MB.`,
                `The video must be at most 50MB. Your file is ${(selected.size / (1024 * 1024)).toFixed(1)}MB.`,
            ));
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }

        setFile(selected);
        const url = URL.createObjectURL(selected);
        setPreviewUrl(url);

        // Duration check via metadata
        const videoEl = document.createElement('video');
        videoEl.preload = 'metadata';
        videoEl.onloadedmetadata = () => {
            const dur = videoEl.duration;
            if (!Number.isFinite(dur) || dur > MAX_DURATION_SECONDS) {
                setFileError(t(
                    'O vídeo deve ter no máximo 60 segundos. Envie um vídeo mais curto.',
                    'The video must be at most 60 seconds. Please send a shorter video.',
                ));
                setFile(null);
                if (previewUrl) URL.revokeObjectURL(previewUrl);
                setPreviewUrl(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
            } else {
                setDuration(dur);
            }
            URL.revokeObjectURL(url);
        };
        videoEl.onerror = () => {
            setFileError(t('Não foi possível ler o vídeo. Envie um arquivo MP4 válido.', 'Could not read the video. Please send a valid MP4 file.'));
            setFile(null);
            if (previewUrl) URL.revokeObjectURL(previewUrl);
            setPreviewUrl(null);
            if (fileInputRef.current) fileInputRef.current.value = '';
            URL.revokeObjectURL(url);
        };
        videoEl.src = url;
    };

    const handleSubmit = async () => {
        if (!file || !consentAccepted || uploading) return;

        setUploading(true);
        setUploadError(null);
        setProgress(0);

        try {
            const { upload } = await import('@vercel/blob/client');

            // Pathname must match the server's expected format:
            //   championship-videos/<championshipId>/<teamId>/<playerId>-<base62>.mp4
            const pathname = `championship-videos/${championshipId}/${teamId}/${playerId}-${randomBase62(12)}.mp4`;

            await upload(pathname, file, {
                access: 'public',
                handleUploadUrl: `/api/championship/teams/${teamId}/players/${playerId}/video/upload`,
                clientPayload: JSON.stringify({
                    player_id: playerId,
                    consent_accepted: true,
                    consent_text_version: 'vradar-cup-2026-v1',
                    guardian_declaration: false,
                    expected_size_bytes: file.size,
                    expected_duration_seconds: Math.round(duration ?? 0),
                    mime_type: 'video/mp4',
                }),
                onUploadProgress: ({ percentage }) => {
                    setProgress(percentage);
                    onProgress?.(percentage);
                },
            });

            onProgress?.(100);
            onSuccess();
        } catch (err) {
            const e = err as UploadErrorLike;
            const message = e?.message
                ? e.message.replace(/^Vercel Blob Error: /i, '')
                : t('Falha no envio. Tente novamente.', 'Upload failed. Please try again.');
            setUploadError(message || t('Falha no envio. Tente novamente.', 'Upload failed. Please try again.'));
            setProgress(0);
            onProgress?.(0);
        } finally {
            setUploading(false);
        }
    };

    const canSubmit = consentAccepted && file !== null && duration !== null && !uploading && !fileError;

    return (
        <div className={styles.overlay} role="dialog" aria-modal="true" aria-label={t('Enviar vídeo em Libras', 'Send Libras video')}>
            <div className={styles.modal}>
                <button
                    type="button"
                    className={styles.closeButton}
                    onClick={onClose}
                    aria-label={t('Fechar', 'Close')}
                    disabled={uploading}
                >
                    ✕
                </button>

                <h2 className={styles.title}>
                    {t('Enviar vídeo em Libras', 'Send Libras video')} — {playerName}
                </h2>

                <div className={styles.consent}>
                    <h3 className={styles.consentTitle}>
                        {t('Termo de consentimento', 'Consent term')}
                    </h3>
                    <div className={styles.consentBox}>
                        <p>
                            TERMO DE CONSENTIMENTO — VRADAR CUP 2026 (versão vradar-cup-2026-v1)
                        </p>
                        <p>
                            Ao enviar este vídeo, você declara que é a pessoa identificada como jogador(a) na
                            inscrição do time e consente com o tratamento dos seus dados pessoais sensíveis
                            (imagem, sinais em Libras contidos no vídeo) pela VRadar, para verificação da sua
                            identidade como jogador(a) surdo(a) na VRadar Cup 2026 (base legal: art. 11, I da
                            LGPD — consentimento).
                        </p>
                        <p>
                            Quem acessa: apenas a equipe de organização. Servidores Vercel Inc. (EUA).
                            Retenção: vídeo automaticamente eliminado em até 7 dias após o encerramento do
                            campeonato. Direitos: você pode solicitar eliminação antecipada por e-mail a
                            privacidade@vradar.com.br. A revogação implica desclassificação do time.
                        </p>
                        <p>
                            Ver Política de Privacidade completa:{' '}
                            <a href={`/${locale}/privacidade`} target="_blank" rel="noopener noreferrer" className={styles.consentLink}>
                                /privacidade
                            </a>
                        </p>
                    </div>
                    <label className={styles.consentCheckbox}>
                        <input
                            type="checkbox"
                            checked={consentAccepted}
                            onChange={e => setConsentAccepted(e.target.checked)}
                            className={styles.consentCheckboxInput}
                        />
                        <span>{t('Li e concordo', 'I have read and agree')}</span>
                    </label>
                </div>

                <div className={styles.fileSection}>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="video/mp4"
                        onChange={handleFileChange}
                        className={styles.fileInput}
                        aria-label={t('Selecionar vídeo', 'Select video')}
                        aria-describedby={fileError ? 'file-error' : undefined}
                    />
                    {fileError && (
                        <p className={styles.error} id="file-error" role="alert">
                            {fileError}
                        </p>
                    )}
                    {previewUrl && (
                        <video src={previewUrl} className={styles.preview} controls muted playsInline />
                    )}
                </div>

                {uploadError && (
                    <p className={styles.error} role="alert">
                        {uploadError}
                    </p>
                )}

                {uploading && (
                    <div
                        className={styles.progressWrap}
                        role="progressbar"
                        aria-valuenow={progress}
                        aria-valuemin={0}
                        aria-valuemax={100}
                    >
                        <div className={styles.progressTrack}>
                            <div className={styles.progressFill} style={{ width: `${progress}%` }} />
                        </div>
                        <span className={styles.progressLabel}>{progress}%</span>
                    </div>
                )}

                <div className={styles.actions}>
                    <button
                        type="button"
                        className={styles.uploadButton}
                        onClick={handleSubmit}
                        disabled={!canSubmit}
                    >
                        {uploading
                            ? t('Enviando...', 'Uploading...')
                            : t('Enviar', 'Upload')}
                    </button>
                    <button
                        type="button"
                        className={styles.cancelButton}
                        onClick={onClose}
                        disabled={uploading}
                    >
                        {t('Cancelar', 'Cancel')}
                    </button>
                </div>
            </div>
        </div>
    );
}
