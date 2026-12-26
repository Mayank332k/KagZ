const FeatherIcon = ({ size = 17, className = '', ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
    {...props}
  >
    <path d="M5 3C3.5 7 4 11 6.5 14l2.7-.2-.6 1.8c2.4 1.4 4.9 1.4 7.4.9C17 11 13 7 5 3z" />
    <path d="M7 7.5c3.2 2.4 6.6 5.6 9 9" />
    <path d="M16 16.5l1.3 3.5" />
    <path d="M13.5 20.5h7" />
  </svg>
);

export default FeatherIcon;
