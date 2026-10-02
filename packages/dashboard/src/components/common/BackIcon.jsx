export default function BackIcon({ className = 'h-5 w-5' }) {
  return (
    <svg
      className={`${className} text-slate-700 dark:text-slate-200`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}
