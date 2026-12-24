const PlusIcon = ({ size = 16, className = '', strokeWidth = 3.3, ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 32 32"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    width={size}
    height={size}
    className={className}
    aria-hidden="true"
    {...props}
  >
    <path d="M16 5v22M5 16h22" />
  </svg>
);

export default PlusIcon;
