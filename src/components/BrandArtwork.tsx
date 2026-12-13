import React from 'react';

export function DuConnectLogo({
  size = 32,
  variant = 'dark',
}: {
  size?: number;
  variant?: 'dark' | 'light';
}) {
  const stroke = variant === 'light' ? '#4ADE80' : '#0B7930';
  const secondary = variant === 'light' ? '#FFFFFF' : '#104832';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="6"
        y="13"
        width="20"
        height="22"
        rx="10"
        transform="rotate(-18 6 13)"
        stroke={secondary}
        strokeWidth="3.8"
      />
      <rect
        x="21"
        y="11"
        width="20"
        height="22"
        rx="10"
        transform="rotate(18 21 11)"
        stroke={stroke}
        strokeWidth="3.8"
      />
    </svg>
  );
}

export function CvsCrest({ size = 40 }: { size?: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="rounded-xl bg-[#0B7930] text-white flex flex-col items-center justify-center shrink-0 border border-[#104832]/20"
      aria-hidden="true"
    >
      <span className="font-display font-bold text-[11px] tracking-tight leading-none">CVS</span>
      <span className="font-mono text-[8px] opacity-80 leading-none mt-0.5">1972</span>
    </div>
  );
}

export function PostMediaPreview({
  src,
  alt,
  caption,
}: {
  src: string;
  alt: string;
  caption?: string;
}) {
  const [failed, setFailed] = React.useState(false);

  if (src === 'svg://campus-courtyard') {
    return (
      <div className="rounded-xl overflow-hidden border border-[#17231D]/10 bg-[#E6EFE9]">
        <svg
          viewBox="0 0 640 300"
          className="w-full h-auto block"
          role="img"
          aria-label={alt}
        >
          <rect width="640" height="300" fill="#D8E8DF" />
          <rect y="220" width="640" height="80" fill="#B7CEBF" />
          <path d="M270 300 L300 220 L340 220 L370 300 Z" fill="#E8E4D8" />
          {/* Main Academic Block */}
          <rect x="130" y="95" width="380" height="125" rx="4" fill="#8B5A44" />
          <rect x="122" y="88" width="396" height="14" rx="2" fill="#6F4432" />
          <rect x="245" y="64" width="150" height="24" rx="3" fill="#0B7930" />
          <text
            x="320"
            y="80"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="11"
            fontWeight="700"
            fontFamily="Plus Jakarta Sans, sans-serif"
            letterSpacing="1.2"
          >
            CVS CAMPUS LIFE
          </text>
          {/* Windows */}
          {[155, 195, 235, 375, 415, 455].map((x) => (
            <g key={x}>
              <rect x={x} y="114" width="22" height="28" rx="2" fill="#2A3B34" />
              <rect x={x} y="158" width="22" height="28" rx="2" fill="#2A3B34" />
            </g>
          ))}
          <rect x="292" y="154" width="56" height="66" rx="2" fill="#17231D" />
          {/* Trees */}
          <circle cx="80" cy="155" r="40" fill="#1E6B43" />
          <rect x="75" y="185" width="10" height="42" fill="#5D4235" />
          <circle cx="560" cy="155" r="40" fill="#104832" />
          <rect x="555" y="185" width="10" height="42" fill="#5D4235" />
        </svg>
        {caption && (
          <div className="px-3.5 py-2 text-xs text-[#17231D]/70 bg-white border-t border-[#17231D]/8">
            {caption}
          </div>
        )}
      </div>
    );
  }

  if (src === 'svg://academic-archive') {
    return (
      <div className="rounded-xl overflow-hidden border border-[#17231D]/10 bg-[#104832] text-white p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-emerald-200/90">DU REVISED UG SYLLABI · SEM 5</p>
            <h4 className="font-display font-semibold text-lg mt-1">
              {caption || 'Academic Resource Index'}
            </h4>
            <p className="text-sm text-white/75 mt-1 max-w-md">
              Verified paper codes, previous year question sets, and structured reading notes.
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center font-mono text-sm font-semibold">
            PYQ
          </div>
        </div>
      </div>
    );
  }

  if (failed) {
    return (
      <div className="rounded-xl border border-[#17231D]/10 bg-[#F1F5F2] p-6 text-center">
        <p className="text-sm font-medium text-[#17231D]">Photo attachment unavailable</p>
        <p className="text-xs text-[#17231D]/60 mt-1">{alt}</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl overflow-hidden border border-[#17231D]/10 bg-[#F1F5F2]">
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full max-h-96 object-cover block"
      />
      {caption && (
        <div className="px-3.5 py-2 text-xs text-[#17231D]/70 bg-white border-t border-[#17231D]/8">
          {caption}
        </div>
      )}
    </div>
  );
}

export function SimulatedIdCard({
  side,
  fullName,
  rollNumber,
  programmeName,
  admissionYear,
  previewUrl,
}: {
  side: 'front' | 'back';
  fullName: string;
  rollNumber: string;
  programmeName: string;
  admissionYear: number;
  previewUrl?: string;
}) {
  if (previewUrl && previewUrl.startsWith('data:image/')) {
    return (
      <div className="rounded-xl overflow-hidden border border-[#17231D]/15 bg-white">
        <img
          src={previewUrl}
          alt={`College ID ${side} side`}
          referrerPolicy="no-referrer"
          className="w-full h-36 object-cover block"
        />
        <div className="px-3 py-1.5 text-xs font-medium text-[#17231D]/70 bg-[#F1F5F2] border-t border-[#17231D]/10">
          Uploaded ID · {side === 'front' ? 'Front Side' : 'Back Side'}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl overflow-hidden border border-[#17231D]/15 bg-white">
      <div className="bg-[#0B7930] px-3 py-2 flex items-center justify-between text-white">
        <span className="text-[11px] font-display font-semibold tracking-wide">
          SAMPLE COLLEGE ID · CVS
        </span>
        <span className="text-[10px] font-mono opacity-85">
          {side === 'front' ? 'FRONT' : 'BACK'}
        </span>
      </div>
      {side === 'front' ? (
        <div className="p-3.5 flex items-center gap-3">
          <div className="w-12 h-14 rounded-lg bg-[#E4ECE7] border border-[#17231D]/10 flex items-center justify-center text-xs font-semibold text-[#104832] shrink-0">
            PHOTO
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#17231D] truncate">{fullName}</p>
            <p className="text-[11px] text-[#17231D]/70 truncate mt-0.5">{programmeName}</p>
            <p className="text-[11px] font-mono text-[#104832] mt-1 tabular-nums">
              Roll: {rollNumber} · Batch {admissionYear}
            </p>
          </div>
        </div>
      ) : (
        <div className="p-3.5 space-y-2">
          <p className="text-[11px] text-[#17231D]/70">
            College of Vocational Studies · University of Delhi, Sheikh Sarai Phase II
          </p>
          <div className="h-5 bg-[#17231D]/10 rounded flex items-center px-2 font-mono text-[10px] tracking-widest text-[#17231D]/70">
            |||| ||| || |||| ||| {rollNumber}
          </div>
          <p className="text-[10px] text-[#17231D]/55">
            Simulated verification card for pilot testing.
          </p>
        </div>
      )}
    </div>
  );
}
