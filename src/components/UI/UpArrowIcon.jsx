const UpArrowIcon = ({ size = 20, className = '', strokeWidth = 4.5, ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="27 26.5 42 42"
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
    <path d="M48 66V29M33 44L48 29L63 44" />
  </svg>
);

export default UpArrowIcon;
