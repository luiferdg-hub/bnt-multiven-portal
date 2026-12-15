export function BntLogo({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 168 40" role="img" aria-label="BNT">
      <rect width="40" height="40" rx="8" fill="currentColor" />
      <text x="20" y="27" textAnchor="middle" fontFamily="Georgia, serif" fontSize="16" fontWeight="700" fill="#F7F4EF">
        B
      </text>
      <text x="52" y="28" fontFamily="Georgia, serif" fontSize="26" fontWeight="700" fill="currentColor">
        BNT
      </text>
    </svg>
  );
}

export function MultivenLogo({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 220 40" role="img" aria-label="Multiven">
      <circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M10 26 V14 L20 22 L30 14 V26" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
      <text x="48" y="28" fontFamily="Georgia, serif" fontSize="24" fontWeight="700" fill="currentColor">
        Multiven
      </text>
    </svg>
  );
}

export function BrandLogo({ brand, className }: { brand: "bnt" | "multiven"; className?: string }) {
  return brand === "bnt" ? <BntLogo className={className} /> : <MultivenLogo className={className} />;
}
