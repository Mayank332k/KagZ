const SourcesIcon = ({ size = 18, strokeWidth = 1.6, className = '', ...props }) => (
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
    <path d="M9 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 0 2-2V5a2 2 0 0 1 2-2Z" />
    <path d="M7 8.5H5a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2" />
    <path d="M11 8h6M11 12h4" />
  </svg>
);

export default SourcesIcon;
