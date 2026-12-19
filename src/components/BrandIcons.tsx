/**
 * Brand marks in their original colors (WhatsApp, Facebook, Instagram, TikTok,
 * YouTube, Google Maps, Gmail). Drawn inline so they stay crisp and need no
 * third-party requests. Decorative: callers provide the accessible label.
 */
type IconProps = { className?: string };
const base = (className?: string) => ({ className: className || 'h-6 w-6', viewBox: '0 0 24 24', 'aria-hidden': true as const, focusable: false as const });

const WA = 'M17.472 14.382c-.022-.015-.044-.03-.067-.045-.21-.105-1.24-.613-1.433-.683-.19-.07-.33-.105-.47.105-.14.21-.54.68-.662.818-.12.137-.24.154-.45.05-.21-.105-.88-.324-1.68-1.037-.62-.55-1.04-1.23-1.16-1.44-.12-.21-.013-.323.093-.427.096-.093.21-.24.315-.36.105-.12.14-.204.21-.34.07-.137.035-.256-.017-.36-.05-.103-.47-1.13-.64-1.54-.167-.403-.335-.347-.46-.353-.12-.006-.257-.007-.394-.007-.137 0-.36.05-.55.25-.19.2-.724.707-.724 1.724 0 1.017.74 2.003.84 2.14.1.137 1.455 2.22 3.527 3.116.492.213.876.34 1.176.435.496.157.947.135 1.3.083.395-.06 1.214-.496 1.385-.975.17-.478.17-.887.12-.975-.05-.088-.18-.135-.39-.24zM12.003 21c-1.6 0-3.15-.42-4.52-1.22l-.32-.19-3.36.88.9-3.27-.2-.32C3.62 15.42 3.12 13.730 3.12 12c0-4.89 3.99-8.88 8.88-8.88 2.37 0 4.6 1.02 6.27 2.69 1.67 1.67 2.69 3.9 2.690 6.27 0 4.89-4 8.88-8.89 8.88zm8.68-15.02C18.421 3.714 15.342 2.5 12.003 2.5a9.47 9.47 0 0 0-9.48 9.48c0 1.83.48 3.61 1.38 5.2l-1.47 5.37 5.5-1.44c1.52.83 3.23 1.27 4.97 1.27a9.472 9.472 0 0 0 9.48-9.48c0-2.54-1-4.92-2.8-6.72z';
export function WhatsAppBrandIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <circle cx="12" cy="12" r="12" fill="#25D366" />
      <path fill="#fff" d={WA} transform="translate(3.3 3.3) scale(.725)" />
    </svg>
  );
}

export function FacebookBrandIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path fill="#fff" d="M13.4 24v-8.6h2.85l.43-3.3H13.4V10c0-.96.27-1.6 1.64-1.6h1.75V5.45a23 23 0 0 0-2.55-.13c-2.52 0-4.25 1.54-4.25 4.37v2.42H7.13v3.3H10V24Z" />
    </svg>
  );
}

export function InstagramBrandIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <defs>
        <radialGradient id="gb-ig-grad" cx="30%" cy="107%" r="150%">
          <stop offset="0" stopColor="#fdf497" />
          <stop offset=".05" stopColor="#fdf497" />
          <stop offset=".45" stopColor="#fd5949" />
          <stop offset=".6" stopColor="#d6249f" />
          <stop offset=".9" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <rect width="24" height="24" rx="6.5" fill="url(#gb-ig-grad)" />
      <rect x="5.2" y="5.2" width="13.6" height="13.6" rx="4" fill="none" stroke="#fff" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="3.25" fill="none" stroke="#fff" strokeWidth="1.7" />
      <circle cx="16.25" cy="7.75" r="1.05" fill="#fff" />
    </svg>
  );
}

const TIKTOK = 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z';
export function TikTokBrandIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <rect width="24" height="24" rx="6.5" fill="#010101" />
      <g transform="translate(5.2 4.6) scale(.56)">
        <path d={TIKTOK} fill="#25F4EE" transform="translate(-1.1 -.9)" />
        <path d={TIKTOK} fill="#FE2C55" transform="translate(1.1 .9)" />
        <path d={TIKTOK} fill="#fff" />
      </g>
    </svg>
  );
}

export function SnapchatBrandIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <rect width="24" height="24" rx="6" fill="#FFFC00" />
      <path fill="#fff" stroke="#111" strokeWidth="1.1" strokeLinejoin="round" d="M12 4.6c2.5 0 4.2 1.9 4.2 4.3v1.7c.5.1 1-.1 1.4-.3.5-.2.9.4.5.8-.5.4-1.2.6-1.7.8.4 1.3 1.5 2.5 2.9 2.9.4.1.4.6 0 .8-.6.3-1.3.3-1.7.5-.2.3-.1.9-.5 1-.6.1-1.2-.2-1.9 0-.9.3-1.7 1.4-3.2 1.4s-2.3-1.1-3.2-1.4c-.7-.2-1.3.1-1.9 0-.4-.1-.3-.7-.5-1-.4-.2-1.1-.2-1.7-.5-.4-.2-.4-.7 0-.8 1.4-.4 2.5-1.6 2.9-2.9-.5-.2-1.2-.4-1.7-.8-.4-.4 0-1 .5-.8.4.2.9.4 1.4.3V8.9c0-2.4 1.7-4.3 4.2-4.3Z"/>
    </svg>
  );
}

export function PinterestBrandIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <circle cx="12" cy="12" r="12" fill="#E60023" />
      <path fill="#fff" d="M12.3 4.5c-4.2 0-6.3 3-6.3 5.5 0 1.5.6 2.9 1.8 3.4.2.1.4 0 .5-.2l.2-.8c.1-.2 0-.3-.1-.5-.4-.4-.6-1-.6-1.8 0-2.3 1.7-4.4 4.5-4.4 2.5 0 3.8 1.5 3.8 3.5 0 2.6-1.2 4.9-2.9 4.9-1 0-1.7-.8-1.4-1.8.3-1.1.8-2.4.8-3.2 0-.7-.4-1.4-1.2-1.4-1 0-1.8 1-1.8 2.4 0 .9.3 1.5.3 1.5l-1.2 5.1c-.3 1.5 0 3.4 0 3.6 0 .1.2.1.2 0 .1-.1 1.3-1.6 1.7-3l.6-2.5c.3.6 1.3 1.2 2.3 1.2 3 0 5-2.7 5-6.4 0-2.8-2.3-5.4-6-5.4Z"/>
    </svg>
  );
}

export function YouTubeBrandIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <rect x="0" y="3.5" width="24" height="17" rx="5" fill="#FF0000" />
      <path fill="#fff" d="M9.75 8.35v7.3L16 12Z" />
    </svg>
  );
}

export function GoogleMapsBrandIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <path fill="#1A73E8" d="M14.45 2.4A7.6 7.6 0 0 0 5.9 4.9l3.9 3.27Z" />
      <path fill="#EA4335" d="M5.9 4.9a7.57 7.57 0 0 0-1.5 4.52c0 1.33.27 2.42.71 3.4l4.69-4.65Z" />
      <path fill="#4285F4" d="M12 6.85a2.58 2.58 0 0 1 1.97 4.24l4.78-4.73A7.6 7.6 0 0 0 14.45 2.4L9.8 8.17A2.57 2.57 0 0 1 12 6.85Z" />
      <path fill="#FBBC04" d="M12 12a2.58 2.58 0 0 1-2.2-3.83l-4.69 4.65c.8 1.79 2.15 3.22 3.53 5.03l5.33-6.76A2.57 2.57 0 0 1 12 12Z" />
      <path fill="#34A853" d="M14.03 10.98 8.64 17.85c.98 1.28 1.97 2.68 2.62 4.36.18.47.4.79.74.79s.56-.32.74-.79c1.58-4.08 4.78-5.65 5.7-9.68.15-.67.16-1.24.16-1.71a7.53 7.53 0 0 0-.85-3.46Z" />
    </svg>
  );
}

export function GmailBrandIcon({ className }: IconProps) {
  return (
    <svg {...base(className)}>
      <path fill="#4285F4" d="M1.64 20.5h3.82v-9.27L0 7.13v11.73c0 .9.73 1.64 1.64 1.64Z" />
      <path fill="#34A853" d="M18.55 20.5h3.82c.9 0 1.63-.73 1.63-1.64V7.13l-5.45 4.1Z" />
      <path fill="#FBBC04" d="M18.55 4.13v7.1L24 7.13V4.95c0-2.02-2.31-3.17-3.93-1.96Z" />
      <path fill="#EA4335" d="M5.46 11.23v-7.1L12 9.04l6.55-4.91v7.1L12 16.14Z" />
      <path fill="#C5221F" d="M0 4.95v2.18l5.46 4.1v-7.1L3.93 2.99C2.31 1.78 0 2.93 0 4.95Z" />
    </svg>
  );
}
