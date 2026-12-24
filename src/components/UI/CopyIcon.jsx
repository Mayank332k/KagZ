const CopyIcon = ({ size = 16, className = '', strokeWidth = 3.3, ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="25 10.5 32 32"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    width={size}
    height={size}
    className={className}
    aria-hidden="true"
    {...props}
  >
    <rect x="27.65" y="12.65" width="19.7" height="19.7" rx="3.5" />
    <path d="M47.35 19.65h3a4 4 0 0 1 4 4v12.7a4 4 0 0 1-4 4h-11.7a4 4 0 0 1-4-4v-4" />
  </svg>
);

export default CopyIcon;
