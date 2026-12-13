// Decorative illustration for the welcome panels (no external images).
export default function Illustration({ className = "h-28 w-32" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 130" className={className} aria-hidden="true" focusable="false">
      <circle cx="80" cy="62" r="50" fill="#ddd3fa" />
      <circle cx="136" cy="24" r="9" fill="#fcd34d" />
      <circle cx="22" cy="96" r="7" fill="#f9c9df" />
      <circle cx="80" cy="44" r="16" fill="#8a5a3b" />
      <circle cx="80" cy="47" r="12" fill="#e9b48f" />
      <path d="M52 100c2-18 14-28 28-28s26 10 28 28z" fill="#7c4dcc" />
      <rect x="46" y="86" width="56" height="30" rx="5" fill="#9aa3b5" />
      <rect x="40" y="114" width="70" height="6" rx="3" fill="#7d8597" />
      <circle cx="74" cy="100" r="3" fill="#eef1f6" />
    </svg>
  );
}
