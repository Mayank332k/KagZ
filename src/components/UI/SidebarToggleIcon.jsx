const SidebarToggleIcon = ({ isOpen = false, side = 'left', size = 20, className = '', strokeWidth = 3.2, ...props }) => {
  const isRight = side === 'right';
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      {...props}
    >
      <rect x="4" y="9" width="40" height="30" rx="8" />
      {isOpen ? (
        <rect x={isRight ? 27 : 11} y="16" width="10" height="16" rx="2" fill="currentColor" stroke="none" />
      ) : (
        <path d={isRight ? 'M35 17V31' : 'M13 17V31'} />
      )}
    </svg>
  );
};

export default SidebarToggleIcon;
