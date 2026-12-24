import { useState, useRef, useLayoutEffect, useEffect, useCallback } from 'react';

/**
 * Custom hook to manage chat scroll behavior with high discipline:
 * - Smooth scroll on new message turn.
 * - Instant, non-conflicting auto-follow during token streaming when pinned to bottom.
 * - Respects user scrolling up (disables auto-follow so user can read freely).
 * - Re-attaches auto-scroll when user scrolls back to bottom or clicks floating button.
 * - Restores scroll position when loading previous messages.
 */
export function useChatScroll({
  chatScrollRef,
  messages,
  isStreaming,
  streamingMessage,
  isRightPanel,
  isLoadingMore,
  hasMore,
  fetchMoreMessages,
}) {
  const [showScrollButton, setShowScrollButton] = useState(false);
  const prevScrollHeightRef = useRef(0);
  const wasLoadingMoreRef = useRef(false);
  const prevMessagesCountRef = useRef(messages.length);
  const isPinnedToBottomRef = useRef(true);
  const isTransitioningRef = useRef(false);
  const transitionTimeoutRef = useRef(null);
  const scrollRafIdRef = useRef(null);
  const scrollAnimationRafRef = useRef(null);
  const scrollEventRafRef = useRef(null);

  const animateScrollTo = useCallback((container, targetTop) => {
    if (!container) return;
    if (scrollAnimationRafRef.current) {
      cancelAnimationFrame(scrollAnimationRafRef.current);
      scrollAnimationRafRef.current = null;
    }

    let position = container.scrollTop;
    const delta = targetTop - position;
    if (Math.abs(delta) < 0.5) {
      container.scrollTop = targetTop;
      return;
    }

    // Fast, subtle critically-damped spring (slight settle, no rubbery bounce)
    const stiffness = 210;
    const damping = 26;
    const mass = 1;
    let velocity = 0;
    let lastTime = performance.now();
    let startTime = lastTime;

    const step = (now) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const displacement = position - targetTop;
      const force = -stiffness * displacement - damping * velocity;
      velocity += (force / mass) * dt;
      position += velocity * dt;

      const settled =
        Math.abs(targetTop - position) < 0.5 && Math.abs(velocity) < 6;
      if (settled || now - startTime > 520) {
        container.scrollTop = targetTop;
        scrollAnimationRafRef.current = null;
        return;
      }

      container.scrollTop = position;
      scrollAnimationRafRef.current = requestAnimationFrame(step);
    };

    scrollAnimationRafRef.current = requestAnimationFrame(step);
  }, []);

  const handleScroll = useCallback(
    (e) => {
      if (isTransitioningRef.current) return;

      if (scrollEventRafRef.current) return;

      const container = e.currentTarget;
      scrollEventRafRef.current = requestAnimationFrame(() => {
        scrollEventRafRef.current = null;
        if (!container || isTransitioningRef.current) return;

        const { scrollTop, scrollHeight, clientHeight } = container;
        const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
        const shouldShowScrollButton = distanceFromBottom > 150;

        // Avoid rerendering the chat when the button state did not change.
        setShowScrollButton((previous) =>
          previous === shouldShowScrollButton ? previous : shouldShowScrollButton,
        );

        if (distanceFromBottom < 80) {
          isPinnedToBottomRef.current = true;
        } else if (distanceFromBottom > 120) {
          isPinnedToBottomRef.current = false;
        }

        // Infinite scroll upwards for history
        if (scrollTop === 0 && !isLoadingMore && hasMore && fetchMoreMessages) {
          prevScrollHeightRef.current = scrollHeight;
          wasLoadingMoreRef.current = true;
          fetchMoreMessages();
        }
      });
    },
    [isLoadingMore, hasMore, fetchMoreMessages]
  );

  const scrollToBottom = useCallback((behavior = 'smooth') => {
    isPinnedToBottomRef.current = true;
    setShowScrollButton(false);
    isTransitioningRef.current = true;
    if (transitionTimeoutRef.current) clearTimeout(transitionTimeoutRef.current);
    transitionTimeoutRef.current = setTimeout(() => {
      isTransitioningRef.current = false;
    }, 360);

    const container = chatScrollRef.current;
    if (!container) return;
    if (behavior === 'auto') {
      if (scrollAnimationRafRef.current) {
        cancelAnimationFrame(scrollAnimationRafRef.current);
        scrollAnimationRafRef.current = null;
      }
      container.scrollTop = container.scrollHeight;
    } else {
      animateScrollTo(container, container.scrollHeight);
    }
  }, [chatScrollRef, animateScrollTo]);

  const scrollToNewTurn = useCallback(() => {
    const container = chatScrollRef.current;
    if (!container) return;

    // Set transition lock so streaming auto-scroll does not fight new turn scroll
    isTransitioningRef.current = true;
    if (transitionTimeoutRef.current) clearTimeout(transitionTimeoutRef.current);
    transitionTimeoutRef.current = setTimeout(() => {
      isTransitioningRef.current = false;
    }, 360);

    const turnNodes = container.querySelectorAll('[data-role="user"], [data-choice-resolved="true"]');
    if (turnNodes.length <= 1) {
      animateScrollTo(container, 0);
      return;
    }

    const targetEl = turnNodes[turnNodes.length - 1];
    if (targetEl) {
      const containerRect = container.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      const relativeTop = targetRect.top - containerRect.top + container.scrollTop;

      const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
      const topOffset = isRightPanel ? 18 : (isMobile ? 18 : 28);
      const targetScroll = Math.max(0, Math.round(relativeTop - topOffset));

      animateScrollTo(container, targetScroll);
    }
  }, [chatScrollRef, isRightPanel, animateScrollTo]);

  const easeScrollToBottom = useCallback(() => {
    const container = chatScrollRef.current;
    if (!container || !isPinnedToBottomRef.current || isTransitioningRef.current) return;

    if (scrollRafIdRef.current) {
      cancelAnimationFrame(scrollRafIdRef.current);
    }

    const stepScroll = () => {
      scrollRafIdRef.current = null;
      if (!container || !isPinnedToBottomRef.current || isTransitioningRef.current) return;

      const maxScroll = container.scrollHeight - container.clientHeight;
      const delta = maxScroll - container.scrollTop;
      if (delta <= 0.5) {
        if (delta > 0) container.scrollTop = maxScroll;
        return;
      }
      container.scrollTop += Math.max(1, delta * 0.38);
      scrollRafIdRef.current = requestAnimationFrame(stepScroll);
    };

    scrollRafIdRef.current = requestAnimationFrame(stepScroll);
  }, [chatScrollRef]);

  // Follow content height growth (e.g., post-stream footer entry) when pinned to bottom
  useEffect(() => {
    const container = chatScrollRef.current;
    const contentEl = container?.firstElementChild;
    if (!contentEl || typeof ResizeObserver === 'undefined') return undefined;

    let lastHeight = contentEl.getBoundingClientRect().height;
    const observer = new ResizeObserver((entries) => {
      const nextHeight = entries[0]?.contentRect?.height ?? lastHeight;
      if (nextHeight > lastHeight + 1 && isPinnedToBottomRef.current && !isTransitioningRef.current) {
        easeScrollToBottom();
      }
      lastHeight = nextHeight;
    });

    observer.observe(contentEl);
    return () => observer.disconnect();
  }, [chatScrollRef, easeScrollToBottom]);

  useLayoutEffect(() => {
    const container = chatScrollRef.current;
    if (!container) return;

    if (wasLoadingMoreRef.current) {
      const newScrollHeight = container.scrollHeight;
      container.scrollTop = newScrollHeight - prevScrollHeightRef.current;
      wasLoadingMoreRef.current = false;
    } else {
      const isNewMessage = messages.length > prevMessagesCountRef.current;

      if (isNewMessage) {
        isPinnedToBottomRef.current = true;
        scrollToNewTurn();
      } else if (isStreaming && isPinnedToBottomRef.current && !isTransitioningRef.current) {
        easeScrollToBottom();
      }
    }

    prevMessagesCountRef.current = messages.length;

    return () => {
      if (scrollRafIdRef.current) {
        cancelAnimationFrame(scrollRafIdRef.current);
      }
      if (scrollAnimationRafRef.current) {
        cancelAnimationFrame(scrollAnimationRafRef.current);
        scrollAnimationRafRef.current = null;
      }
      if (scrollEventRafRef.current) {
        cancelAnimationFrame(scrollEventRafRef.current);
        scrollEventRafRef.current = null;
      }
    };
  }, [
    messages,
    isStreaming,
    streamingMessage?.content?.length,
    streamingMessage?.workingSteps?.length,
    isRightPanel,
    scrollToNewTurn,
    easeScrollToBottom,
    chatScrollRef,
  ]);

  return {
    showScrollButton,
    handleScroll,
    scrollToBottom,
    scrollToNewTurn,
  };
}
