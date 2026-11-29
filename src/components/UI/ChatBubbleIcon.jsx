const ChatBubbleIcon = ({ size, className = 'w-5 h-5', strokeWidth = 7, children, ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="41 5.5 102 102"
    fill="none"
    width={size}
    height={size}
    className={className}
    aria-hidden="true"
    {...props}
  >
    <path
      d="M76 87 A45.5 37 0 1 0 58 77 C58 85 54 93 47.5 98 C58 98.5 69 94 76 87 Z"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {children}
  </svg>
);

export default ChatBubbleIcon;
