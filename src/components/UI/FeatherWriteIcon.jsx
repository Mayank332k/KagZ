const FeatherWriteIcon = ({ size = 17, className = '', ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
    {...props}
  >
    <path d="M10 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v4" />
    <path d="M8 8h6M8 12h3" />
    <g transform="translate(16 16) rotate(45) scale(.55) translate(-12 -12)" strokeWidth="3.2">
      <path d="M12 1.5C6 6 6 13 12 17.500 18 13 18 6 12 1.500z" />
      <path d="M12 22.500V8" />
    </g>
  </svg>
);

export default FeatherWriteIcon;
