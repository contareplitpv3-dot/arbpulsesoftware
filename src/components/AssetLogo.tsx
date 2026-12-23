import type { ReactNode } from 'react';

interface AssetLogoProps {
  symbol: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

interface AssetMeta {
  bg: string;
  fg: string;
  ring: string;
  glyph: (fg: string) => ReactNode;
}

const SIZE_CLASSES: Record<NonNullable<AssetLogoProps['size']>, { box: string; text: string }> = {
  xs: { box: 'w-5 h-5', text: 'text-[8px]' },
  sm: { box: 'w-7 h-7', text: 'text-[10px]' },
  md: { box: 'w-9 h-9', text: 'text-[11px]' },
  lg: { box: 'w-10 h-10', text: 'text-xs' },
};

function extractBaseAsset(symbol: string): string {
  const clean = symbol.trim().toUpperCase();
  const parts = clean.split('/');
  return parts[0] || clean;
}

const ASSET_REGISTRY: Record<string, AssetMeta> = {
  BTC: {
    bg: '#F7931A',
    fg: '#FFFFFF',
    ring: 'rgba(247,147,26,0.45)',
    glyph: (fg) => (
      <g fill={fg}>
        <path d="M11.6 6.2h1.4v2h1.2v-2h1.4v2.1c1.6.3 2.7 1.2 2.7 2.8 0 1-.5 1.8-1.4 2.2 1.2.4 1.9 1.3 1.9 2.6 0 2-1.5 3.1-3.2 3.3v2.2h-1.4v-2.1h-1.2v2.1h-1.4v-2.1H9.3v-1.6h1c.4 0 .6-.2.6-.6v-6.8c0-.4-.2-.6-.6-.6h-1V8.2h2.3V6.2Zm1.3 3.7v2.7h1.4c1 0 1.6-.5 1.6-1.3 0-.9-.6-1.4-1.6-1.4h-1.4Zm0 4.3v3h1.7c1.2 0 1.9-.5 1.9-1.5s-.7-1.5-1.9-1.5h-1.7Z" />
      </g>
    ),
  },
  ETH: {
    bg: '#627EEA',
    fg: '#FFFFFF',
    ring: 'rgba(98,126,234,0.45)',
    glyph: (fg) => (
      <g fill={fg}>
        <path d="M14 5.2L8.4 14.3l5.6 3.3 5.6-3.3L14 5.2Z" opacity="0.95" />
        <path d="M14 5.2v12.4l5.6-3.3L14 5.2Z" opacity="0.65" />
        <path d="M14 18.8l-5.6-3.3L14 23l5.6-7.5-5.6 3.3Z" opacity="0.95" />
        <path d="M14 18.8V23l5.6-7.5-5.6 3.3Z" opacity="0.65" />
      </g>
    ),
  },
  SOL: {
    bg: 'linear-gradient(135deg, #9945FF 0%, #14F195 100%)',
    fg: '#FFFFFF',
    ring: 'rgba(20,241,149,0.4)',
    glyph: (fg) => (
      <g fill={fg}>
        <path d="M8.6 17.6c.2-.2.4-.3.7-.3h11.1c.4 0 .6.5.3.8l-1.9 1.9c-.2.2-.4.3-.7.3H7c-.4 0-.6-.5-.3-.8l1.9-1.9Z" />
        <path d="M8.6 7.9c.2-.2.4-.3.7-.3h11.1c.4 0 .6.5.3.8l-1.9 1.9c-.2.2-.4.3-.7.3H7c-.4 0-.6-.5-.3-.8l1.9-1.9Z" />
        <path d="M18.8 12.7c-.2-.2-.4-.3-.7-.3H7c-.4 0-.6.5-.3.8l1.9 1.9c.2.2.4.3.7.3h11.1c.4 0 .6-.5.3-.8l-1.9-1.9Z" />
      </g>
    ),
  },
  ZIL: {
    bg: '#49C1BF',
    fg: '#062022',
    ring: 'rgba(73,193,191,0.45)',
    glyph: (fg) => (
      <g fill={fg}>
        <path d="M8.5 7.4l9.5 4.2v2.4l-6.1 2.8 6.1 2.7v2.4l-9.5-4.3v-2.4l6.2-2.8-6.2-2.6V7.4Z" />
        <path d="M18 7.4l-2.6 1.1 2.6 1.1V7.4Z" opacity="0.65" />
      </g>
    ),
  },
  XRP: {
    bg: '#161A24',
    fg: '#FFFFFF',
    ring: 'rgba(255,255,255,0.28)',
    glyph: (fg) => (
      <g fill={fg}>
        <path d="M19.3 7.5h1.9l-5.2 5.1c-1.1 1.1-2.9 1.1-4 0L6.8 7.5h1.9l4.2 4.1c.6.6 1.6.6 2.2 0l4.2-4.1ZM8.7 20.5H6.8l5.2-5.1c1.1-1.1 2.9-1.1 4 0l5.2 5.1h-1.9l-4.2-4.1c-.6-.6-1.6-.6-2.2 0l-4.2 4.1Z" />
      </g>
    ),
  },
  DOGE: {
    bg: '#C2A633',
    fg: '#FFFFFF',
    ring: 'rgba(194,166,51,0.45)',
    glyph: (fg) => (
      <g fill="none" stroke={fg} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.2 8.2h4.2c3.2 0 5.4 2.2 5.4 5.8s-2.2 5.8-5.4 5.8h-4.2V8.2Z" />
        <path d="M7.6 14h6.8" />
      </g>
    ),
  },
  ADA: {
    bg: '#0033AD',
    fg: '#FFFFFF',
    ring: 'rgba(59,130,246,0.45)',
    glyph: (fg) => (
      <g fill={fg}>
        <circle cx="14" cy="14" r="2.1" />
        <circle cx="14" cy="8.2" r="1.35" />
        <circle cx="14" cy="19.8" r="1.35" />
        <circle cx="9" cy="11.1" r="1.35" />
        <circle cx="19" cy="11.1" r="1.35" />
        <circle cx="9" cy="16.9" r="1.35" />
        <circle cx="19" cy="16.9" r="1.35" />
        <circle cx="14" cy="5.2" r="0.8" opacity="0.7" />
        <circle cx="14" cy="22.8" r="0.8" opacity="0.7" />
        <circle cx="6.2" cy="14" r="0.8" opacity="0.7" />
        <circle cx="21.8" cy="14" r="0.8" opacity="0.7" />
      </g>
    ),
  },
  AVAX: {
    bg: '#E84142',
    fg: '#FFFFFF',
    ring: 'rgba(232,65,66,0.45)',
    glyph: (fg) => (
      <g fill={fg}>
        <path d="M13.3 7.6c.4-.7 1.4-.7 1.8 0l2.1 3.7c.2.4.2.9 0 1.3l-3.8 6.5c-.2.4-.7.6-1.1.6H8.6c-.8 0-1.3-.9-.9-1.5l5.6-10.6Z" />
        <path d="M17.5 14.3c.4-.6 1.3-.6 1.7 0l2.1 3.9c.3.6-.1 1.5-.9 1.5h-4.1c-.8 0-1.3-.9-.9-1.5l2.1-3.9Z" />
      </g>
    ),
  },
  LINK: {
    bg: '#2A5ADA',
    fg: '#FFFFFF',
    ring: 'rgba(42,90,218,0.48)',
    glyph: (fg) => (
      <polygon
        points="14,6.4 20.4,10.1 20.4,17.9 14,21.6 7.6,17.9 7.6,10.1"
        fill="none"
        stroke={fg}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
    ),
  },
  ARB: {
    bg: '#213147',
    fg: '#FFFFFF',
    ring: 'rgba(40,160,240,0.45)',
    glyph: () => (
      <g>
        <polygon
          points="14,5.6 21,9.7 21,18.3 14,22.4 7,18.3 7,9.7"
          fill="none"
          stroke="#96BEDC"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M12.2 10.2h2.2l-3.6 8.2H8.6l3.6-8.2Z" fill="#FFFFFF" />
        <path d="M15.8 10.2H18l-3.4 8.2h-2.2l3.4-8.2Z" fill="#28A0F0" />
      </g>
    ),
  },
  OP: {
    bg: '#FF0420',
    fg: '#FFFFFF',
    ring: 'rgba(255,4,32,0.45)',
    glyph: (fg) => (
      <g fill={fg}>
        <path d="M10.4 10.2c2.1 0 3.3 1.5 2.8 3.8-.5 2.3-2.2 3.8-4.4 3.8s-3.3-1.5-2.8-3.8c.5-2.3 2.2-3.8 4.4-3.8Zm-.3 2c-.9 0-1.6.7-1.9 1.8-.2 1.1.2 1.8 1.1 1.8.9 0 1.6-.7 1.9-1.8.2-1.1-.2-1.8-1.1-1.8Z" />
        <path d="M15.2 10.4h3.5c1.8 0 2.8 1.1 2.4 2.7-.3 1.7-1.6 2.7-3.4 2.7h-1.6l-.5 2h-2.1l1.7-7.4Zm1.7 1.8l-.4 1.8h1.3c.7 0 1.1-.3 1.2-.9.1-.6-.2-.9-.9-.9h-1.2Z" />
      </g>
    ),
  },
  NEAR: {
    bg: '#00EC97',
    fg: '#071712',
    ring: 'rgba(0,236,151,0.42)',
    glyph: (fg) => (
      <path
        d="M9 19V9l10 10V9"
        fill="none"
        stroke={fg}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
  SUI: {
    bg: '#4DA2FF',
    fg: '#FFFFFF',
    ring: 'rgba(77,162,255,0.48)',
    glyph: (fg) => (
      <g fill="none" stroke={fg} strokeWidth="2.1" strokeLinecap="round">
        <path d="M14 6.2c3.2 4 5.2 6.8 5.2 9.4a5.2 5.2 0 1 1-10.4 0c0-2.6 2-5.4 5.2-9.4Z" />
        <path d="M11.6 15.2c1.2-1.1 3.6-1.1 4.8 0" />
      </g>
    ),
  },
  TON: {
    bg: '#0098EA',
    fg: '#FFFFFF',
    ring: 'rgba(0,152,234,0.48)',
    glyph: (fg) => (
      <g fill="none" stroke={fg} strokeWidth="2" strokeLinejoin="round">
        <path d="M8.5 9.2h11c.9 0 1.4 1 1 1.7L14 21.3 7.5 10.9c-.4-.7.1-1.7 1-1.7Z" />
        <path d="M14 9.2v12.1" />
      </g>
    ),
  },
  AAVE: {
    bg: 'linear-gradient(135deg, #2EBAC6 0%, #B6509E 100%)',
    fg: '#FFFFFF',
    ring: 'rgba(182,80,158,0.45)',
    glyph: (fg) => (
      <g fill="none" stroke={fg} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9.2 20L14 7.6 18.8 20" />
        <path d="M10.4 14.5h4.2" />
      </g>
    ),
  },
  APT: {
    bg: '#11161C',
    fg: '#2DD8A3',
    ring: 'rgba(45,216,163,0.4)',
    glyph: (fg) => (
      <g fill={fg}>
        <path d="M7 9.2h11.5l1.3-1.4H8.3L7 9.2Z" />
        <path d="M6.4 13.8h13.7l1.3-1.4H7.7l-1.3 1.4Z" />
        <path d="M7.6 18.4h12.3l1.3-1.4H8.9l-1.3 1.4Z" />
      </g>
    ),
  },
  INJ: {
    bg: 'linear-gradient(135deg, #0082FA 0%, #00F2FE 100%)',
    fg: '#FFFFFF',
    ring: 'rgba(0,242,254,0.4)',
    glyph: (fg) => (
      <g fill="none" stroke={fg} strokeWidth="2.2" strokeLinecap="round">
        <path d="M16.5 7.4A6.9 6.9 0 0 0 7.6 15.8" />
        <path d="M11.5 20.6A6.9 6.9 0 0 0 20.4 12.2" />
        <circle cx="14" cy="14" r="2.2" fill={fg} stroke="none" />
      </g>
    ),
  },
  TUSD: {
    bg: '#1A5AFF',
    fg: '#FFFFFF',
    ring: 'rgba(26,90,255,0.48)',
    glyph: (fg) => (
      <path d="M8.2 8.4h11.6v2.7h-4.4v9h-2.8v-9H8.2V8.4Z" fill={fg} />
    ),
  },
  ONDO: {
    bg: '#11131A',
    fg: '#FFFFFF',
    ring: 'rgba(255,255,255,0.32)',
    glyph: (fg) => (
      <g fill="none" stroke={fg} strokeWidth="2">
        <circle cx="14" cy="14" r="6.2" />
        <path d="M8.2 12.6h11.6M8.2 15.6h11.6" strokeWidth="1.6" opacity="0.8" />
      </g>
    ),
  },
  RENDER: {
    bg: '#1A1118',
    fg: '#FF4B4B',
    ring: 'rgba(255,75,75,0.45)',
    glyph: (fg) => (
      <g fill={fg}>
        <circle cx="14" cy="14" r="6.4" fill="none" stroke={fg} strokeWidth="2.1" />
        <path d="M14 7.6A6.4 6.4 0 0 1 20.4 14H14V7.6Z" />
        <circle cx="14" cy="14" r="2.2" fill="#FFFFFF" />
      </g>
    ),
  },
  FET: {
    bg: '#1D2951',
    fg: '#5CE1E6',
    ring: 'rgba(92,225,230,0.42)',
    glyph: (fg) => (
      <g fill={fg}>
        <rect x="8.2" y="8.2" width="2.5" height="2.5" rx="0.5" />
        <rect x="12.8" y="8.2" width="2.5" height="2.5" rx="0.5" />
        <rect x="17.4" y="8.2" width="2.5" height="2.5" rx="0.5" />
        <rect x="8.2" y="12.8" width="2.5" height="2.5" rx="0.5" />
        <rect x="12.8" y="12.8" width="2.5" height="2.5" rx="0.5" />
        <rect x="8.2" y="17.4" width="2.5" height="2.5" rx="0.5" />
      </g>
    ),
  },
  ETHFI: {
    bg: 'linear-gradient(135deg, #4F46E5 0%, #9333EA 100%)',
    fg: '#FFFFFF',
    ring: 'rgba(147,51,234,0.45)',
    glyph: (fg) => (
      <g fill={fg}>
        <path d="M14 6.4l4.8 7.6L14 16.9 9.2 14 14 6.4Z" />
        <path d="M14 18.2l4.8-2.8L14 21.8l-4.8-6.4 4.8 2.8Z" opacity="0.72" />
      </g>
    ),
  },
  MOVE: {
    bg: '#FFDA00',
    fg: '#0B0B10',
    ring: 'rgba(255,218,0,0.45)',
    glyph: (fg) => (
      <path
        d="M7.6 19V9.4l3.6 4.8L14 10.6l2.8 3.6 3.6-4.8V19"
        fill="none"
        stroke={fg}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
  WIF: {
    bg: 'linear-gradient(135deg, #D97757 0%, #F2B880 100%)',
    fg: '#FFFFFF',
    ring: 'rgba(242,184,128,0.42)',
    glyph: (fg) => (
      <g fill={fg}>
        <path d="M8.8 14.8c0-3.2 2.3-5.6 5.2-5.6s5.2 2.4 5.2 5.6v1.8H8.8v-1.8Z" opacity="0.92" />
        <rect x="7.4" y="16" width="13.2" height="2.6" rx="1.3" />
      </g>
    ),
  },
};

export function AssetLogo({ symbol, size = 'md', className = '' }: AssetLogoProps) {
  const base = extractBaseAsset(symbol);
  const meta = ASSET_REGISTRY[base];
  const dims = SIZE_CLASSES[size];

  if (!meta) {
    return (
      <div
        aria-hidden="true"
        className={`${dims.box} rounded-full shrink-0 flex items-center justify-center font-bold text-[#F5F5FA] bg-[#1E1E2E] border border-[#32324A] ${dims.text} ${className}`}
      >
        {base.slice(0, 3)}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${dims.box} rounded-full shrink-0 flex items-center justify-center overflow-hidden ${className}`}
      style={{
        background: meta.bg,
        boxShadow: `inset 0 0 0 1px ${meta.ring}`,
      }}
    >
      <svg viewBox="0 0 28 28" className="w-full h-full">
        {meta.glyph(meta.fg)}
      </svg>
    </div>
  );
}
