import type { SuccessCardSettings, SuccessCardThemeId } from '../lib/types';

export interface SuccessThemePreset {
  id: SuccessCardThemeId;
  name: string;
  outerBg: string;
  borderColor: string;
  swooshColor: string;
  headerBg: string;
  successStripBg: string;
  footerBg: string;
}

export const SUCCESS_THEME_PRESETS: SuccessThemePreset[] = [
  {
    id: 'electric-blue',
    name: 'Electric Blue',
    outerBg: 'linear-gradient(145deg, #0ea5e9 0%, #38bdf8 45%, #0284c7 100%)',
    borderColor: '#38bdf8',
    swooshColor: 'rgba(255, 255, 255, 0.25)',
    headerBg: '#ffffff',
    successStripBg: 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(90deg, #0284c7 0%, #0ea5e9 100%)',
  },
  {
    id: 'midnight-gold',
    name: 'Midnight Gold',
    outerBg: 'linear-gradient(145deg, #0f172a 0%, #1e293b 60%, #b45309 100%)',
    borderColor: '#f59e0b',
    swooshColor: 'rgba(251, 191, 36, 0.25)',
    headerBg: '#fefce8',
    successStripBg: 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(90deg, #0f172a 0%, #b45309 100%)',
  },
  {
    id: 'rose-pink',
    name: 'Rose Pink',
    outerBg: 'linear-gradient(145deg, #ec4899 0%, #f472b6 50%, #db2777 100%)',
    borderColor: '#f472b6',
    swooshColor: 'rgba(255, 255, 255, 0.28)',
    headerBg: '#ffffff',
    successStripBg: 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(90deg, #db2777 0%, #ec4899 100%)',
  },
  {
    id: 'fresh-green',
    name: 'Fresh Green',
    outerBg: 'linear-gradient(145deg, #16a34a 0%, #84cc16 50%, #15803d 100%)',
    borderColor: '#4ade80',
    swooshColor: 'rgba(255, 255, 255, 0.25)',
    headerBg: '#ffffff',
    successStripBg: 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(90deg, #15803d 0%, #16a34a 100%)',
  },
  {
    id: 'neon-violet',
    name: 'Neon Violet',
    outerBg: 'linear-gradient(145deg, #4c1d95 0%, #7c3aed 50%, #6d28d9 100%)',
    borderColor: '#a78bfa',
    swooshColor: 'rgba(255, 255, 255, 0.24)',
    headerBg: '#ffffff',
    successStripBg: 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(90deg, #4c1d95 0%, #6d28d9 100%)',
  },
  {
    id: 'sunset-orange',
    name: 'Sunset Orange',
    outerBg: 'linear-gradient(145deg, #ea580c 0%, #f59e0b 52%, #d97706 100%)',
    borderColor: '#fb923c',
    swooshColor: 'rgba(255, 255, 255, 0.25)',
    headerBg: '#ffffff',
    successStripBg: 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(90deg, #c2410c 0%, #ea580c 100%)',
  },
  {
    id: 'ocean-teal',
    name: 'Ocean Teal',
    outerBg: 'linear-gradient(145deg, #0f766e 0%, #06b6d4 52%, #0e7490 100%)',
    borderColor: '#2dd4bf',
    swooshColor: 'rgba(255, 255, 255, 0.24)',
    headerBg: '#ffffff',
    successStripBg: 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(90deg, #0f766e 0%, #0891b2 100%)',
  },
  {
    id: 'soft-lavender',
    name: 'Soft Lavender',
    outerBg: 'linear-gradient(145deg, #9333ea 0%, #c084fc 52%, #a855f7 100%)',
    borderColor: '#c084fc',
    swooshColor: 'rgba(255, 255, 255, 0.26)',
    headerBg: '#ffffff',
    successStripBg: 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(90deg, #7e22ce 0%, #a855f7 100%)',
  },
  {
    id: 'sky-blue',
    name: 'Sky Blue',
    outerBg: 'linear-gradient(145deg, #2563eb 0%, #60a5fa 52%, #0284c7 100%)',
    borderColor: '#60a5fa',
    swooshColor: 'rgba(255, 255, 255, 0.26)',
    headerBg: '#ffffff',
    successStripBg: 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(90deg, #1d4ed8 0%, #2563eb 100%)',
  },
  {
    id: 'mint-aqua',
    name: 'Mint Aqua',
    outerBg: 'linear-gradient(145deg, #059669 0%, #2dd4bf 52%, #10b981 100%)',
    borderColor: '#34d399',
    swooshColor: 'rgba(255, 255, 255, 0.25)',
    headerBg: '#ffffff',
    successStripBg: 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(90deg, #047857 0%, #0d9488 100%)',
  },
];

export const DEFAULT_SUCCESS_CARD_SETTINGS: SuccessCardSettings = {
  themeMode: 'sequential',
  fixedThemeId: 'electric-blue',
  cardWidth: 360,
  padding: 7,
  fontSize: 12,
  borderRadius: 14,
  shadowStrength: 18,
  headerBg: '',
  successStripBg: '',
  footerBg: '',
  autoHideUserId: true,
  hiddenUserIdLabel: '✕ ID hidden',
  showHiddenUserIdRow: true,
  maskPnr: true,
  showRouteRow: true,
  showPaymentRow: true,
  showTagsRow: true,
  showFooterRow: true,
  animationEnabled: true,
  notificationDurationSec: 8,
};

export function getSuccessThemePreset(themeId: SuccessCardThemeId): SuccessThemePreset {
  return SUCCESS_THEME_PRESETS.find((t) => t.id === themeId) || SUCCESS_THEME_PRESETS[0];
}

export function maskPnrValue(pnr: string, mask: boolean): string {
  const digits = String(pnr || '').replace(/[^0-9A-Za-z]/g, '');
  if (!digits) return '';
  if (!mask) return digits;
  if (digits.length <= 3) return digits;
  return `${digits.slice(0, 3)}${'X'.repeat(digits.length - 3)}`;
}

export interface SuccessCardData {
  routeCode: string;
  pairLabel?: string;
  trainNo?: string;
  travelClass?: string;
  quota?: string;
  journeyDate?: string;
  pnr?: string;
  userId?: string;
  isConfirmedSuccess?: boolean;
  paymentLabel?: string;
  ipLabel?: string;
  engineLabel?: string;
  bookedTime?: string;
  availabilityText?: string;
  isDemo?: boolean;
}

interface SuccessCardViewProps {
  data: SuccessCardData;
  themeId: SuccessCardThemeId;
  settings: SuccessCardSettings;
  onClose?: () => void;
}

export function SuccessCardView({ data, themeId, settings, onClose }: SuccessCardViewProps) {
  const preset = getSuccessThemePreset(themeId);
  const headerPillBg = settings.headerBg.trim() || preset.headerBg;
  const stripStyle = settings.successStripBg.trim() || preset.successStripBg;
  const footerStyle = settings.footerBg.trim() || preset.footerBg;

  const pnrText = data.pnr ? maskPnrValue(data.pnr, settings.maskPnr) : '';
  const showUserBlock =
    Boolean(data.userId) || (Boolean(data.isConfirmedSuccess) && settings.autoHideUserId && settings.showHiddenUserIdRow);
  const displayedUserText =
    data.isConfirmedSuccess && settings.autoHideUserId
      ? settings.hiddenUserIdLabel || '✕ ID hidden'
      : data.userId || '';

  const routeSummary = [
    data.routeCode,
    data.trainNo,
    data.travelClass && data.quota ? `${data.travelClass}:${data.quota}` : data.travelClass || data.quota,
    data.journeyDate,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      style={{
        width: '100%',
        maxWidth: settings.cardWidth,
        borderRadius: settings.borderRadius,
        border: `2px solid ${preset.borderColor}`,
        background: preset.outerBg,
        padding: settings.padding,
        paddingTop: settings.padding + 10,
        fontSize: settings.fontSize,
        boxShadow: `0 10px ${Math.max(8, settings.shadowStrength)}px rgba(2, 6, 23, 0.28)`,
        position: 'relative',
        overflow: 'hidden',
        transition: settings.animationEnabled ? 'transform 180ms ease, opacity 180ms ease' : 'none',
        color: '#0f172a',
      }}
    >
      {/* Top decorative swoosh (strictly behind card rows, never behind text) */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: -18,
          left: -20,
          right: -20,
          height: 54,
          background: `radial-gradient(ellipse at 30% 40%, ${preset.swooshColor}, transparent 68%)`,
          transform: 'rotate(-4deg)',
          pointerEvents: 'none',
        }}
      />

      {/* Gold Crown centered at top */}
      <div
        aria-hidden="true"
        style={{
          position: 'relative',
          display: 'flex',
          justifyContent: 'center',
          marginBottom: -10,
          marginTop: -8,
          zIndex: 3,
        }}
      >
        <svg width="28" height="18" viewBox="0 0 28 18" fill="none">
          <path
            d="M3 15L1 4L8 9L14 2L20 9L27 4L25 15H3Z"
            fill="url(#crownGrad)"
            stroke="#b45309"
            strokeWidth="1.2"
          />
          <defs>
            <linearGradient id="crownGrad" x1="1" y1="2" x2="27" y2="15" gradientUnits="userSpaceOnUse">
              <stop stopColor="#fde047" />
              <stop offset="1" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      <div style={{ position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', gap: 5 }}>
        {/* 1. White Header Pill: Train Icon + BDTS_LAU | TATKAL PRO | PAIR 1 */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
            padding: '5px 8px',
            borderRadius: Math.max(6, settings.borderRadius - 5),
            background: headerPillBg,
            color: '#0f172a',
            boxShadow: '0 2px 6px rgba(15, 23, 42, 0.12)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
            <span
              style={{
                width: 17,
                height: 17,
                borderRadius: 4,
                background: '#0284c7',
                color: '#fff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 10,
                fontWeight: 900,
                flexShrink: 0,
              }}
            >
              🚆
            </span>
            <span style={{ fontWeight: 900, fontSize: settings.fontSize, letterSpacing: '0.01em', whiteSpace: 'nowrap' }}>
              {data.routeCode}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontWeight: 900, fontSize: settings.fontSize + 1, letterSpacing: '0.03em' }}>
            <span>TATKAL PRO</span>
            {data.isDemo && (
              <span
                style={{
                  fontSize: 8.5,
                  fontWeight: 900,
                  padding: '1px 4px',
                  borderRadius: 4,
                  background: '#fef08a',
                  color: '#0f172a',
                  border: '1px solid #f59e0b',
                }}
              >
                DEMO
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {data.pairLabel && (
              <span
                style={{
                  fontSize: Math.max(10, settings.fontSize - 1),
                  fontWeight: 800,
                  padding: '1px 6px',
                  borderRadius: 5,
                  border: '1.5px solid #334155',
                  color: '#0f172a',
                  background: '#f8fafc',
                  whiteSpace: 'nowrap',
                }}
              >
                {data.pairLabel}
              </span>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close notification"
                style={{
                  border: 'none',
                  background: '#ef4444',
                  color: '#fff',
                  width: 17,
                  height: 17,
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 900,
                  cursor: 'pointer',
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            )}
          </div>
        </div>

        {/* 2. Solid Green Success Strip + White Check Circle + Masked PNR */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '5px 9px',
            borderRadius: Math.max(6, settings.borderRadius - 5),
            background: stripStyle,
            color: '#ffffff',
            fontWeight: 800,
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.28)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            <span
              style={{
                width: 16,
                height: 16,
                borderRadius: 999,
                background: '#ffffff',
                color: '#16a34a',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 11,
                fontWeight: 900,
                flexShrink: 0,
              }}
            >
              ✓
            </span>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>Success By TATKAL PRO</span>
          </span>
          {pnrText && (
            <span style={{ fontFamily: 'monospace', fontWeight: 900, fontSize: settings.fontSize - 0.5, whiteSpace: 'nowrap' }}>
              PNR {pnrText}
            </span>
          )}
        </div>

        {/* 3. White Route Summary Row */}
        {settings.showRouteRow && routeSummary && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              padding: '4px 9px',
              borderRadius: Math.max(6, settings.borderRadius - 6),
              background: '#ffffff',
              color: '#0f172a',
              fontWeight: 800,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            <span style={{ color: '#1d4ed8', fontSize: settings.fontSize + 1 }}>🚆</span>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{routeSummary}</span>
          </div>
        )}

        {/* 4. White Split Row: User ID (Auto-Hidden) | Payment Method */}
        {settings.showPaymentRow && (showUserBlock || data.paymentLabel) && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: showUserBlock && data.paymentLabel ? '1fr 1fr' : '1fr',
              borderRadius: Math.max(6, settings.borderRadius - 6),
              background: '#ffffff',
              color: '#0f172a',
              overflow: 'hidden',
            }}
          >
            {showUserBlock && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 8px',
                  fontWeight: 700,
                  color: data.isConfirmedSuccess && settings.autoHideUserId ? '#dc2626' : '#0f172a',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                <span style={{ color: '#0284c7' }}>👤</span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{displayedUserText}</span>
              </div>
            )}
            {data.paymentLabel && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 8px',
                  fontWeight: 800,
                  borderLeft: showUserBlock ? '1px solid #cbd5e1' : 'none',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                <span style={{ color: '#7e22ce' }}>📄</span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{data.paymentLabel}</span>
              </div>
            )}
          </div>
        )}

        {/* 5. White 3-Column Strip: Home IP | PT | API (plain labels with separators) */}
        {settings.showTagsRow && (data.ipLabel || data.quota || data.engineLabel) && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              borderRadius: Math.max(6, settings.borderRadius - 6),
              background: '#ffffff',
              color: '#0f172a',
              fontWeight: 800,
              fontSize: Math.max(10, settings.fontSize - 1),
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '3px 6px' }}>
              <span style={{ color: '#0284c7' }}>🏠</span>
              <span>{data.ipLabel || 'Home IP'}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '3px 6px', borderLeft: '1px solid #cbd5e1' }}>
              <span style={{ color: '#4f46e5' }}>🚆</span>
              <span>{data.quota || 'PT'}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '3px 6px', borderLeft: '1px solid #cbd5e1' }}>
              <span style={{ color: '#16a34a' }}>☁</span>
              <span>{data.engineLabel || 'API'}</span>
            </div>
          </div>
        )}

        {/* 6. Theme-Colored Split Footer: Clock + BOOKED TIME | Signal + AVL */}
        {settings.showFooterRow && (data.bookedTime || data.availabilityText) && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1.1fr',
              alignItems: 'center',
              borderRadius: Math.max(6, settings.borderRadius - 5),
              background: footerStyle,
              color: '#ffffff',
              overflow: 'hidden',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 9px' }}>
              <span style={{ fontSize: settings.fontSize + 3, lineHeight: 1 }}>🕒</span>
              <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.05 }}>
                <span style={{ fontFamily: 'monospace', fontWeight: 900, fontSize: settings.fontSize + 2 }}>
                  {data.bookedTime || ''}
                </span>
                <span style={{ fontSize: 8, fontWeight: 800, letterSpacing: '0.06em', opacity: 0.9 }}>
                  BOOKED TIME
                </span>
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                padding: '6px 9px',
                borderLeft: '1px solid rgba(255,255,255,0.32)',
                fontFamily: 'monospace',
                fontWeight: 900,
                fontSize: settings.fontSize + 1,
                whiteSpace: 'nowrap',
              }}
            >
              <span aria-hidden="true">📶</span>
              <span>{data.availabilityText || ''}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
