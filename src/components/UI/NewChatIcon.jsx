import ChatBubbleIcon from './ChatBubbleIcon';

const NewChatIcon = ({ strokeWidth = 7, ...props }) => (
  <ChatBubbleIcon strokeWidth={strokeWidth} {...props}>
    <path
      d="M92 36V68M76 52H108"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  </ChatBubbleIcon>
);

export default NewChatIcon;
