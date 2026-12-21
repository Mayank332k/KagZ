const ChevronRightIcon = ({ size = 14, strokeWidth = 5, className = '', ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 48 48"
    width={size}
    height={size}
    fill="none"
    className={className}
    aria-hidden="true"
    {...props}
  >
    <path
      d="M19 13 L30 24 L19 35"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export default ChevronRightIcon;
