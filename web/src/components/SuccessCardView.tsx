import type { SuccessCardSettings, SuccessCardThemeId } from '../lib/types';

export interface SuccessThemePreset {
  id: SuccessCardThemeId;
  name: string;
  headerBg: string;
  headerText: string;
  borderColor: string;
  cardBg: string;
  successStripBg: string;
  footerBg: string;
  footerAccent: string;
  waveColor: string;
}

export const SUCCESS_THEME_PRESETS: SuccessThemePreset[] = [
  {
    id: 'electric-blue',
    name: 'Electric Blue',
    headerBg: 'linear-gradient(135deg, #0284c7 0%, #38bdf8 100%)',
    headerText: '#ffffff',
    borderColor: '#0ea5e9',
    cardBg: 'linear-gradient(180deg, #f0f9ff 0%, #e0f2fe 100%)',
    successStripBg: 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(135deg, #0369a1 0%, #0284c7 100%)',
    footerAccent: '#0ea5e9',
    waveColor: 'rgba(14, 165, 233, 0.18)',
  },
  {
    id: 'midnight-gold',
    name: 'Midnight Gold',
    headerBg: 'linear-gradient(135deg, #0f172a 0%, #1e293b 65%, #b45309 100%)',
    headerText: '#fef3c7',
    borderColor: '#f59e0b',
    cardBg: 'linear-gradient(180deg, #0f172a 0%, #1e293b 100%)',
    successStripBg: 'linear-gradient(90deg, #15803d 0%, #16a34a 100%)',
    footerBg: 'linear-gradient(135deg, #1e293b 0%, #b45309 100%)',
    footerAccent: '#fbbf24',
    waveColor: 'rgba(245, 158, 11, 0.18)',
  },
  {
    id: 'rose-pink',
    name: 'Rose Pink',
    headerBg: 'linear-gradient(135deg, #db2777 0%, #f472b6 100%)',
    headerText: '#ffffff',
    borderColor: '#ec4899',
    cardBg: 'linear-gradient(180deg, #fdf2f8 0%, #fce7f3 100%)',
    successStripBg: 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(135deg, #be185d 0%, #ec4899 100%)',
    footerAccent: '#f472b6',
    waveColor: 'rgba(236, 72, 153, 0.18)',
  },
  {
    id: 'fresh-green',
    name: 'Fresh Green',
    headerBg: 'linear-gradient(135deg, #16a34a 0%, #84cc16 100%)',
    headerText: '#ffffff',
    borderColor: '#22c55e',
    cardBg: 'linear-gradient(180deg, #f0fdf4 0%, #dcfce7 100%)',
    successStripBg: 'linear-gradient(90deg, #15803d 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(135deg, #15803d 0%, #16a34a 100%)',
    footerAccent: '#22c55e',
    waveColor: 'rgba(34, 197, 94, 0.18)',
  },
  {
    id: 'neon-violet',
    name: 'Neon Violet',
    headerBg: 'linear-gradient(135deg, #5b21b6 0%, #7c3aed 100%)',
    headerText: '#ffffff',
    borderColor: '#8b5cf6',
    cardBg: 'linear-gradient(180deg, #f5f3ff 0%, #ede9fe 100%)',
    successStripBg: 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 100%)',
    footerAccent: '#8b5cf6',
    waveColor: 'rgba(139, 92, 246, 0.18)',
  },
  {
    id: 'sunset-orange',
    name: 'Sunset Orange',
    headerBg: 'linear-gradient(135deg, #ea580c 0%, #f59e0b 100%)',
    headerText: '#ffffff',
    borderColor: '#f97316',
    cardBg: 'linear-gradient(180deg, #fff7ed 0%, #ffedd5 100%)',
    successStripBg: 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(135deg, #c2410c 0%, #f97316 100%)',
    footerAccent: '#fb923c',
    waveColor: 'rgba(249, 115, 22, 0.18)',
  },
  {
    id: 'ocean-teal',
    name: 'Ocean Teal',
    headerBg: 'linear-gradient(135deg, #0f766e 0%, #06b6d4 100%)',
    headerText: '#ffffff',
    borderColor: '#14b8a6',
    cardBg: 'linear-gradient(180deg, #f0fdfa 0%, #ccfbf1 100%)',
    successStripBg: 'linear-gradient(90deg, #15803d 0%, #10b981 100%)',
    footerBg: 'linear-gradient(135deg, #115e59 0%, #0d9488 100%)',
    footerAccent: '#14b8a6',
    waveColor: 'rgba(20, 184, 166, 0.18)',
  },
  {
    id: 'soft-lavender',
    name: 'Soft Lavender',
    headerBg: 'linear-gradient(135deg, #9333ea 0%, #c084fc 100%)',
    headerText: '#ffffff',
    borderColor: '#a855f7',
    cardBg: 'linear-gradient(180deg, #faf5ff 0%, #f3e8ff 100%)',
    successStripBg: 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(135deg, #7e22ce 0%, #a855f7 100%)',
    footerAccent: '#c084fc',
    waveColor: 'rgba(168, 85, 247, 0.18)',
  },
  {
    id: 'sky-blue',
    name: 'Sky Blue',
    headerBg: 'linear-gradient(135deg, #2563eb 0%, #60a5fa 100%)',
    headerText: '#ffffff',
    borderColor: '#3b82f6',
    cardBg: 'linear-gradient(180deg, #eff6ff 0%, #dbeafe 100%)',
    successStripBg: 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(135deg, #1d4ed8 0%, #3b82f6 100%)',
    footerAccent: '#60a5fa',
    waveColor: 'rgba(59, 130, 246, 0.18)',
  },
  {
    id: 'mint-aqua',
    name: 'Mint Aqua',
    headerBg: 'linear-gradient(135deg, #059669 0%, #2dd4bf 100%)',
    headerText: '#ffffff',
    borderColor: '#10b981',
    cardBg: 'linear-gradient(180deg, #ecfdf5 0%, #d1fae5 100%)',
    successStripBg: 'linear-gradient(90deg, #15803d 0%, #22c55e 100%)',
    footerBg: 'linear-gradient(135deg, #047857 0%, #10b981 100%)',
    footerAccent: '#2dd4bf',
    waveColor: 'rgba(16, 185, 129, 0.18)',
  },
];

export const DEFAULT_SUCCESS_CARD_SETTINGS: SuccessCardSettings = {
  themeMode: 'sequential',
  fixedThemeId: 'electric-blue',
  cardWidth: 370,
  padding: 8,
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

/**
 * Compact, wide, low-height 10-theme TATKAL PRO Success Card.
 * - Never embeds full User ID in DOM/title/aria-label once confirmed success hides it.
 * - Hides missing fields instead of showing fake values.
 */
export function SuccessCardView({ data, themeId, settings, onClose }: SuccessCardViewProps) {
  const preset = getSuccessThemePreset(themeId);
  const headerStyle = settings.headerBg.trim() || preset.headerBg;
  const stripStyle = settings.successStripBg.trim() || preset.successStripBg;
  const footerStyle = settings.footerBg.trim() || preset.footerBg;

  const isMidnight = themeId === 'midnight-gold';
  const rowBg = isMidnight ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.94)';
  const rowText = isMidnight ? '#f8fafc' : '#0f172a';
  const rowMuted = isMidnight ? '#cbd5e1' : '#475569';
  const rowBorder = isMidnight ? 'rgba(245, 158, 11, 0.35)' : 'rgba(15, 23, 42, 0.1)';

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

  const plainTags = [data.ipLabel, data.quota, data.engineLabel].filter(Boolean);

  return (
    <div
      style={{
        width: '100%',
        maxWidth: settings.cardWidth,
        borderRadius: settings.borderRadius,
        border: `2px solid ${preset.borderColor}`,
        background: preset.cardBg,
        padding: settings.padding,
        fontSize: settings.fontSize,
        boxShadow: `0 10px ${Math.max(8, settings.shadowStrength)}px rgba(2, 6, 23, 0.24)`,
        position: 'relative',
        overflow: 'hidden',
        transition: settings.animationEnabled ? 'transform 180ms ease, opacity 180ms ease' : 'none',
        color: rowText,
      }}
    >
      {/* Subtle decorative corner glow behind card chrome (never behind text) */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(circle at 88% 8%, ${preset.waveColor}, transparent 42%)`,
          pointerEvents: 'none',
        }}
      />

      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 5 }}>
        {/* 1. Compact Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '5px 8px',
            borderRadius: Math.max(6, settings.borderRadius - 4),
            background: headerStyle,
            color: preset.headerText,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <span style={{ fontWeight: 900, letterSpacing: '0.02em', whiteSpace: 'nowrap' }}>
              {data.routeCode}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontWeight: 900, letterSpacing: '0.04em' }}>
            <span aria-hidden="true" style={{ color: '#fbbf24' }}>👑</span>
            <span>TATKAL PRO</span>
            {data.isDemo && (
              <span
                style={{
                  fontSize: 9,
                  fontWeight: 900,
                  padding: '1px 5px',
                  borderRadius: 4,
                  background: '#fef08a',
                  color: '#0f172a',
                }}
              >
                DEMO
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {data.pairLabel && (
              <span
                style={{
                  fontSize: Math.max(10, settings.fontSize - 1),
                  fontWeight: 800,
                  padding: '1px 7px',
                  borderRadius: 6,
                  background: 'rgba(255,255,255,0.2)',
                  border: '1px solid rgba(255,255,255,0.4)',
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
                  background: 'rgba(239, 68, 68, 0.9)',
                  color: '#fff',
                  width: 18,
                  height: 18,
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

        {/* 2. Thin Green Success Strip + Masked PNR */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '4px 9px',
            borderRadius: Math.max(6, settings.borderRadius - 5),
            background: stripStyle,
            color: '#ffffff',
            fontWeight: 800,
          }}
        >
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            ✓ Success By TATKAL PRO
          </span>
          {pnrText && (
            <span style={{ fontFamily: 'monospace', fontWeight: 900, whiteSpace: 'nowrap' }}>
              PNR {pnrText}
            </span>
          )}
        </div>

        {/* 3. Compact Train / Route Row */}
        {settings.showRouteRow && routeSummary && (
          <div
            style={{
              padding: '4px 9px',
              borderRadius: Math.max(6, settings.borderRadius - 6),
              background: rowBg,
              border: `1px solid ${rowBorder}`,
              fontWeight: 800,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {routeSummary}
          </div>
        )}

        {/* 4. Compact User ID (Auto-Hidden on Confirmed Success) & Payment Block */}
        {settings.showPaymentRow && (showUserBlock || data.paymentLabel) && (
          <div style={{ display: 'grid', gridTemplateColumns: showUserBlock && data.paymentLabel ? '1fr 1fr' : '1fr', gap: 5 }}>
            {showUserBlock && (
              <div
                style={{
                  padding: '4px 8px',
                  borderRadius: Math.max(6, settings.borderRadius - 6),
                  background: rowBg,
                  border: `1px solid ${rowBorder}`,
                  fontWeight: 700,
                  color: data.isConfirmedSuccess && settings.autoHideUserId ? '#dc2626' : rowText,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {displayedUserText}
              </div>
            )}
            {data.paymentLabel && (
              <div
                style={{
                  padding: '4px 8px',
                  borderRadius: Math.max(6, settings.borderRadius - 6),
                  background: rowBg,
                  border: `1px solid ${rowBorder}`,
                  fontWeight: 800,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {data.paymentLabel}
              </div>
            )}
          </div>
        )}

        {/* 5. Plain Labels Row with Separators (No Circles / No Pills) */}
        {settings.showTagsRow && plainTags.length > 0 && (
          <div
            style={{
              padding: '2px 6px',
              fontSize: Math.max(10, settings.fontSize - 1),
              fontWeight: 700,
              color: rowMuted,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            {plainTags.join('  •  ')}
          </div>
        )}

        {/* 6. Compact Footer: Booked Time & Availability */}
        {settings.showFooterRow && (data.bookedTime || data.availabilityText) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '5px 9px',
              borderRadius: Math.max(6, settings.borderRadius - 5),
              background: footerStyle,
              color: '#ffffff',
              fontWeight: 800,
              fontFamily: 'monospace',
            }}
          >
            <span>{data.bookedTime ? `${data.bookedTime} BOOKED` : ''}</span>
            <span>{data.availabilityText || ''}</span>
          </div>
        )}
      </div>
    </div>
  );
}
