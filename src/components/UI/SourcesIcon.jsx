const SourcesIcon = ({ size = 18, strokeWidth = 1.75, className = '', ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    {...props}
  >
    <rect x="3" y="7" width="15" height="14" rx="2" />
    <path d="M6 7V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-1" />
    <path d="M7 12.5h7M7 16h4" />
  </svg>
);

export default SourcesIcon;
