import React from 'react';

const QuoteIcon = ({ size = 14, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M7 6.5C4.8 6.5 3 8.3 3 10.5s1.8 4 4 4c.2 0 .4 0 .6-.05C7.200 15.700 6.200 16.600 4.900 17c-.6.2-.9.800-.7 1.350.2.550.8.800 1.350.650C8.800 18 11 15 11 11v-.5c0-2.200-1.8-4-4-4Z" />
    <path d="M17 6.5c-2.200 0-4 1.800-4 4s1.800 4 4 4c.2 0 .4 0 .6-.05-.4 1.250-1.400 2.150-2.700 2.550-.6.2-.9.800-.7 1.350.2.550.8.800 1.350.650C18.800 18 21 15 21 11v-.5c0-2.200-1.8-4-4-4Z" />
  </svg>
);

export default QuoteIcon;
