const AccountIcon = ({
  size = 16,
  className = "",
  strokeWidth = 1.5,
  ...props
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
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
    <circle cx="12" cy="7.5" r="4.25" />
    <path d="M4 20.5c1.3-4 4.3-6 8-6s6.7 2 8 6" />
  </svg>
);

export default AccountIcon;
