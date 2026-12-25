const HighThinkingIcon = ({ size = 18, className = "" }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="67 58 144 144"
    width={size}
    height={size}
    fill="none"
    strokeLinecap="round"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M98.5 170.5 A57.3 57.3 0 1 1 179.5 170.5"
      stroke="#323232"
      strokeWidth="10"
    />
    <path
      d="M98.5 170.5 A57.3 57.3 0 0 1 139 72.7"
      stroke="#A1BBFE"
      strokeWidth="10"
    />
    <path d="M139 91 V116" stroke="#FFFFFF" strokeWidth="10" />
    <circle cx="139" cy="130" r="13.5" stroke="#FFFFFF" strokeWidth="9.2" />
  </svg>
);

export default HighThinkingIcon;
