export type CueKind = 'steps' | 'shot' | 'explosion';

interface CueShapeProps {
    kind: CueKind;
    size?: number;
}

const cueColor: Record<CueKind, string> = {
    steps: 'var(--hud-green)',
    shot: 'var(--hud-orange)',
    explosion: 'var(--hud-yellow)',
};

// Each sound type has its own shape as well as its own color, so the cue
// stays readable for color-blind players and in grayscale.
export default function CueShape({ kind, size = 24 }: CueShapeProps) {
    const color = cueColor[kind];

    return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={{ display: 'inline-block', flexShrink: 0 }}>
            {kind === 'steps' && (
                <path d="M12 2 L22 12 L12 22 L2 12 Z" fill={color} />
            )}
            {kind === 'shot' && (
                <path d="M12 2 L23 21 L1 21 Z" fill={color} />
            )}
            {kind === 'explosion' && (
                <>
                    <circle cx="12" cy="12" r="6.5" fill={color} />
                    <circle cx="12" cy="12" r="10.5" fill="none" stroke={color} strokeWidth="2" strokeDasharray="3 3" />
                </>
            )}
        </svg>
    );
}
