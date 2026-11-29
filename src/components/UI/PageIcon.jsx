const PageIcon = ({ size = 16, className = '', strokeWidth = 1.6, ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="1 1 22 22"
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
    <path d="M13.5 2.5H8A3.5 3.5 0 0 0 4.5 6v12A3.5 3.5 0 0 0 8 21.5h8a3.5 3.5 0 0 0 3.5-3.5V8.5Z" />
    <path d="M13.5 2.5V6A2.5 2.5 0 0 0 16 8.5h3.5" />
  </svg>
);

export default PageIcon;
