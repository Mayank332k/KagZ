import React from "react";

const HighThinkingIcon = ({ size = 18, strokeWidth = 1.75, className = "" }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M3 17a9 9 0 0 1 18 0" />
    <circle cx="12" cy="17" r="2" />
    <path d="M13.64 15.85 L17.3 13.3" />
  </svg>
);

export default HighThinkingIcon;
