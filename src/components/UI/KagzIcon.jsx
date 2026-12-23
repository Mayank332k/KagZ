const KagzIcon = ({ size = 20, className = "", ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 512 512"
    width={size}
    height={size}
    fill="currentColor"
    className={className}
    aria-hidden="true"
    {...props}
  >
    <ellipse cx="100" cy="230" rx="52" ry="58" transform="rotate(-20 100 230)" />
    <ellipse cx="194" cy="134" rx="56" ry="64" transform="rotate(-6 194 134)" />
    <ellipse cx="318" cy="134" rx="56" ry="64" transform="rotate(6 318 134)" />
    <ellipse cx="412" cy="230" rx="52" ry="58" transform="rotate(20 412 230)" />
    <path d="M256 242 C330 242 414 320 414 390 C414 447 370 474 326 464 C298 458 282 446 256 446 C230 446 214 458 186 464 C142 474 98 447 98 390 C98 320 182 242 256 242 Z" />
  </svg>
);

export default KagzIcon;
