const line = {
  width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor",
  strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
} as const;

/** The site's own mark. app/icon.svg is the same drawing. */
export const Mark = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
    <rect width="24" height="24" rx="5" fill="#0f766e" />
    <path d="M5 17.5 9.8 11l3.4 4.4 2-2.4 3.8 4.5z" fill="#fff" />
    <circle cx="15.8" cy="8" r="1.9" fill="#fff" />
  </svg>
);

export const CopyIcon = () => (
  <svg {...line}><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path d="M3.5 10.5h-.25A.75.75 0 0 1 2.5 9.75v-6.5a.75.75 0 0 1 .75-.75h6.5a.75.75 0 0 1 .75.75v.25" /></svg>
);

export const CheckIcon = () => <svg {...line}><path d="m3 8.5 3.25 3.25L13 5" /></svg>;

export const ArrowIcon = () => <svg {...line}><path d="M3 8h10M9 4l4 4-4 4" /></svg>;
