const DownArrowIcon = ({ size = 20, className = '', strokeWidth = 4.5, ...props }) => (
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
    <path d="M48 29V66M33 51L48 66L63 51" />
  </svg>
);

export default DownArrowIcon;
