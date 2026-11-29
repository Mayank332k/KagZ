const HomeIcon = ({ size = 18, className = '', strokeWidth = 1.6, ...props }) => (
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
    <path d="M10.7 3.5a2 2 0 0 1 2.6 0l7 6a2 2 0 0 1 .7 1.5v7.5a2.5 2.5 0 0 1-2.5 2.5H15v-5a3 3 0 0 0-6 0v5H5.5A2.5 2.5 0 0 1 3 18.5V11a2 2 0 0 1 .7-1.5Z" />
  </svg>
);

export default HomeIcon;
