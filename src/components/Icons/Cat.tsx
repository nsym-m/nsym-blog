export function Cat({ size = 29 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 11 4 3l5 4q3-1 6 0l5-4 1 8q3 10-9 10T3 11Z" />
      <path d="M8 12v1m8-1v1m-5 3q1 1 2 0M1 14l3 1m-3 3 3-1m19-3-3 1m3 3-3-1" />
    </svg>
  )
}
