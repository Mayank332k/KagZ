const NewChatIcon = ({
  size,
  className = "w-5 h-5",
  strokeWidth = 2.9,
  ...props
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="16 14 50 50"
    fill="none"
    width={size}
    height={size}
    className={className}
    aria-hidden="true"
    {...props}
  >
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M35.8 20.4H30C25.8 20.4 22.8 23.6 22.8 27.800V50C22.8 54.4 26 57.4 30.2 57.4H52.2C56.4 57.4 59.6 54.2 59.6 50V44" />
      <path d="M52.4 21.2C54.1 19.7 56.500 19.8 58.2 21.400C60.1 23.200 60.2 26 58.5 27.800L44.6 42.400C42.3 44.8 38.500 45.9 34.4 46.300C34.7 42.300 35.4 38.4 37.8 35.900Z" />
    </g>
  </svg>
);

export default NewChatIcon;
