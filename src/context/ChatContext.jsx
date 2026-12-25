import { useState, useRef, useEffect, useMemo, startTransition } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { chatAPI, invalidateCache } from '../services/api';
import { useToast } from './ToastContext';
import { createStreamPacer } from '../utils/streamPacer';
import { isComposioTool, getComposioLabel, getComposioPlatform } from '../utils/thoughtParser';

import { ChatContext, ChatStreamContext } from './ChatContextDefinition';
import { normalizeChatModel } from '../constants/chatModels';

export const ChatProvider = ({ children }) => {
  const { showToast } = useToast();

  // Startup & Reload behavior: 'resume' (remember last chat/state) or 'fresh' (start fresh on new page)
  const [chatStartupMode, setChatStartupModeState] = useState(
    () => localStorage.getItem('noema-chat-startup-mode') || 'resume'
  );

  const [sessionId, setSessionId] = useState(() => {
    const mode = localStorage.getItem('noema-chat-startup-mode') || 'resume';
    if (mode === 'resume') {
      const saved = localStorage.getItem('noema-last-chat-session');
      if (saved) return saved;
    }
    return uuidv4();
  });

  const [messages, setMessages] = useState(() => {
    const mode = localStorage.getItem('noema-chat-startup-mode') || 'resume';
    if (mode === 'resume') {
      try {
        const saved = localStorage.getItem('noema-last-chat-messages');
        if (saved) return JSON.parse(saved);
      } catch (err) {
        console.warn('Failed to parse cached chat messages:', err);
      }
    }
    return [];
  });

  const [nextCursor, setNextCursor] = useState(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  
  const [query, setQuery] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState(null);
  const [isResponseWriting, setIsResponseWriting] = useState(false);
  const [contextStatus, setContextStatus] = useState(null);
  const streamingMessageRef = useRef(null);
  const isResponseWritingRef = useRef(false);
  const sessionIdRef = useRef(sessionId);
  const isStreamingRef = useRef(false);

  useEffect(() => {
    sessionIdRef.current = sessionId;
    isStreamingRef.current = isStreaming;
  }, [sessionId, isStreaming]);

  const updateStreamingMessage = (updater) => {
    const current = streamingMessageRef.current;
    const next = typeof updater === 'function' ? updater(current) : updater;
    streamingMessageRef.current = next;
    setStreamingMessage(next);
  };
  
  const [isRightChatOpen, setIsRightChatOpenState] = useState(() => {
    const mode = localStorage.getItem('noema-chat-startup-mode') || 'resume';
    if (mode === 'resume') {
      return localStorage.getItem('noema-right-chat-open') === 'true';
    }
    return false;
  });

  const setIsRightChatOpen = (valOrFn) => {
    setIsRightChatOpenState((prev) => {
      const nextVal = typeof valOrFn === 'function' ? valOrFn(prev) : valOrFn;
      const mode = localStorage.getItem('noema-chat-startup-mode') || 'resume';
      if (mode === 'resume') {
        localStorage.setItem('noema-right-chat-open', String(nextVal));
      } else {
        localStorage.removeItem('noema-right-chat-open');
      }
      return nextVal;
    });
  };

  const updateChatStartupMode = (mode) => {
    setChatStartupModeState(mode);
    localStorage.setItem('noema-chat-startup-mode', mode);
    if (mode === 'fresh') {
      localStorage.removeItem('noema-last-chat-session');
      localStorage.removeItem('noema-last-chat-messages');
      localStorage.removeItem('noema-right-chat-open');
    } else {
      if (messages.length > 0 && sessionId) {
        localStorage.setItem('noema-last-chat-session', sessionId);
        try {
          localStorage.setItem('noema-last-chat-messages', JSON.stringify(messages));
        } catch {
          // Ignore localStorage quota / serialization errors
        }
      }
      if (isRightChatOpen) {
        localStorage.setItem('noema-right-chat-open', 'true');
      }
    }
  };
  
  // Model & Thinking States
  const [selectedModel, setSelectedModel] = useState(
    () => normalizeChatModel(localStorage.getItem('noema-chat-model')),
  );
  const [isThinking, setIsThinking] = useState(
    () => localStorage.getItem('noema-chat-thinking') === 'true',
  );
  const [chatError, setChatError] = useState(null); // { message: string, query: string }
  
  const abortControllerRef = useRef(null);

  const updateSelectedModel = (model) => {
    const normalized = normalizeChatModel(model);
    setSelectedModel(normalized);
    localStorage.setItem('noema-chat-model', normalized);
  };

  const updateIsThinking = (enabled) => {
    setIsThinking(enabled);
    localStorage.setItem('noema-chat-thinking', String(enabled));
  };

  const stopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    setIsResponseWriting(false);
    isResponseWritingRef.current = false;
  };

  const sendMessage = async (userQuery, historyOverride = null, pageContext = null, options = {}) => {
    if (!userQuery.trim() || isStreaming) return;

    setChatError(null);
    setQuery('');

    // Capture history before appending new user message
    const history = historyOverride || messages;
    let chatHistory = history.map(msg => ({ role: msg.role, content: msg.content }));

    // If pageContext is provided, prepend a system context with open page details
    if (pageContext && pageContext.title) {
      const truncatedContent = pageContext.content && pageContext.content.length > 15000
        ? pageContext.content.slice(0, 15000) + "\n...[truncated]"
        : (pageContext.content || "(Empty page)");

      chatHistory = [
        {
          role: 'system',
          content: `The user currently has this note/page open in the editor and attached as context:\nTitle: "${pageContext.title}"\nContent:\n${truncatedContent}`
        },
        ...chatHistory
      ];
    }

    setMessages((prev) => [
      ...prev,
      {
        role: 'user',
        content: userQuery,
        pageContext: pageContext ? { id: pageContext.id, title: pageContext.title } : null,
        isChoiceResponse: Boolean(options?.isChoiceResponse),
      },
    ]);

    const initialStreamMsg = {
      clientId: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: 'assistant',
      content: '',
      sources: [],
      status: null,
      stateType: 'thinking',
      startedAt: Date.now(),
      workingSteps: [],
      thoughts: [],
      thinkingContent: '',
    };
    streamingMessageRef.current = initialStreamMsg;
    setStreamingMessage(initialStreamMsg);
    setIsStreaming(true);
    setIsResponseWriting(false);
    isResponseWritingRef.current = false;

    const activeModel = selectedModel;
    
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    // Ultra-smooth, bounded-lag token pacer via requestAnimationFrame
    const makePacer = () => createStreamPacer({
      onFlush: (chunk) => {
        updateStreamingMessage((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            content: (prev.content || '') + chunk,
          };
        });
      },
    });
    let pacer = makePacer();

    const enqueueStreamContent = (text, immediate = false) => {
      if (!isResponseWritingRef.current) {
        isResponseWritingRef.current = true;
        setIsResponseWriting(true);
      }
      if (immediate) {
        pacer.flushImmediately();
        updateStreamingMessage((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            content: (prev.content || '') + text,
          };
        });
        return;
      }

      pacer.push(text);
    };

    const flushQueueImmediately = () => {
      pacer.flushImmediately();
    };

    const MAX_RECONNECT_ATTEMPTS = 3;
    let attempt = 0;
    let completedSuccessfully = false;
    let streamError = false;
    let memoryStartedAt = null;
    let usedManagePages = false;

    try {
      while (attempt <= MAX_RECONNECT_ATTEMPTS && !signal.aborted) {
        try {
          for await (const event of chatAPI.ask(userQuery, chatHistory, activeModel, sessionId, isThinking, signal)) {
            if (signal.aborted) break;

            if (event.type === 'sources') {
              flushQueueImmediately();
              updateStreamingMessage((prev) => {
                if (!prev) return prev;
                const incomingSources = Array.isArray(event.data) ? event.data : [];
                const prevSteps = Array.isArray(prev.workingSteps) ? [...prev.workingSteps] : [];

                // Attach source sub-steps to the active or latest search tool
                const updatedSteps = prevSteps.map((s, idx) => {
                  const isMatch = s.isLive || idx === prevSteps.length - 1;
                  if (isMatch && (s.tool === 'search_workspace' || s.tool === 'web_search' || s.tool === 'deep_research')) {
                    const existingTexts = new Set((s.subSteps || []).map(st => st.text));
                    const newSubSteps = [...(s.subSteps || [])];
                    incomingSources.forEach((src) => {
                      const title = src.domain ? `Read ${src.domain}` : `Read ${src.title || src.url}`;
                      if (!existingTexts.has(title)) {
                        existingTexts.add(title);
                        newSubSteps.push({
                          text: title,
                          title: src.title,
                          domain: src.domain,
                          url: src.url,
                          pageId: src.pageId,
                          stateType: s.tool === 'search_workspace' ? 'workspace_search' : 'web_search',
                          timestamp: Date.now(),
                        });
                      }
                    });
                    return {
                      ...s,
                      hasSources: incomingSources.length > 0 || s.hasSources,
                      subSteps: newSubSteps,
                    };
                  }
                  return s;
                });

                const mergedSources = [...(Array.isArray(prev.sources) ? prev.sources : [])];
                const seenKeys = new Set(mergedSources.map((src) => src?.url || src?.pageId || src?.title).filter(Boolean));
                incomingSources.forEach((src) => {
                  const key = src?.url || src?.pageId || src?.title;
                  if (!key || !seenKeys.has(key)) {
                    if (key) seenKeys.add(key);
                    mergedSources.push(src);
                  }
                });

                return {
                  ...prev,
                  sources: mergedSources,
                  workingSteps: updatedSteps,
                };
              });
            } else if (event.type === 'tool_start') {
              if (event.tool === 'manage_pages') {
                usedManagePages = true;
              }
              updateStreamingMessage((prev) => {
                if (!prev) return prev;
                const prevSteps = Array.isArray(prev.workingSteps) ? [...prev.workingSteps] : [];
                const isComposio = isComposioTool(event.tool);
                
                // Single dedicated entry per tool call with human event narration
                const eventText = typeof event.event === 'string' ? event.event.trim() : '';
                const msgText = typeof event.message === 'string' ? event.message.trim() : '';
                const queryText = typeof event.query === 'string' ? event.query : '';
                const isMonologue = /^(?:the\s+user|i\s+need\s+to|let\s+me|things\s+in\s+one\s+turn)\b/i.test(eventText);
                const cleanEvent = (!isMonologue && eventText) ? eventText : '';
                const composioCtx = isComposio
                  ? [
                      eventText,
                      msgText,
                      queryText,
                      event.toolkit,
                      event.platform,
                      event.toolSlug,
                      typeof event.args === 'string' ? event.args : JSON.stringify(event.args || ''),
                      typeof event.input === 'string' ? event.input : JSON.stringify(event.input || ''),
                      typeof event.params === 'string' ? event.params : JSON.stringify(event.params || ''),
                    ]
                      .filter(Boolean)
                      .join(' ')
                  : '';
                const composioLabel = isComposio
                  ? getComposioLabel(event.tool, composioCtx)
                  : '';
                const composioPlatform = isComposio
                  ? getComposioPlatform(event.tool, composioCtx)
                  : null;
                const runningText = isComposio
                  ? composioLabel
                  : (cleanEvent || msgText || `Running ${event.tool}...`);

                const execText = isComposio
                  ? composioLabel
                  : (queryText && event.tool === 'search_workspace')
                    ? `Searching notes for "${queryText}"...`
                    : (queryText && event.tool === 'web_search')
                      ? `Searching for "${queryText}"`
                      : (msgText || `Running ${event.tool}...`);

                const resolvedStateType = isComposio
                  ? 'composio'
                  : event.tool === 'user_memory'
                    ? (event.action === 'save' ? 'memory' : 'remembering')
                    : (event.tool || event.stateType || 'action');

                const subSteps = [];
                if (!isComposio && execText && execText !== cleanEvent) {
                  subSteps.push({
                    text: execText,
                    tool: event.tool,
                    query: queryText || undefined,
                    action: event.action,
                    stateType: event.tool === 'user_memory' ? 'memory' : event.tool,
                  });
                }

                const newStep = {
                  id: `tool-${event.tool}-${Date.now()}-${prevSteps.length}`,
                  type: 'tool_call',
                  event: isComposio ? composioLabel : (cleanEvent || runningText),
                  tool: event.tool,
                  platform: composioPlatform,
                  text: runningText,
                  runningLabel: runningText,
                  execMessage: execText,
                  subSteps,
                  query: queryText || undefined,
                  action: event.action,
                  domain: event.domain,
                  url: event.url,
                  stateType: resolvedStateType,
                  status: 'running',
                  isLive: true,
                  timestamp: Date.now(),
                };

                return {
                  ...prev,
                  status: runningText,
                  stateType: resolvedStateType || prev.stateType,
                  workingSteps: [...prevSteps, newStep],
                };
              });
            } else if (event.type === 'tool_end') {
              updateStreamingMessage((prev) => {
                if (!prev) return prev;
                const prevSteps = Array.isArray(prev.workingSteps) ? [...prev.workingSteps] : [];
                const isComposio = isComposioTool(event.tool);
                const completionEvent = typeof event.event === 'string' ? event.event.trim() : '';

                const updatedSteps = prevSteps.map((s) => {
                  if (s.tool === event.tool && s.isLive) {
                    const resolvedText = isComposio
                      ? getComposioLabel(event.tool, completionEvent || s.runningLabel)
                      : (completionEvent || s.runningLabel || s.text);
                    return {
                      ...s,
                      text: resolvedText,
                      resolvedLabel: resolvedText,
                      isLive: false,
                      hasSources: s.hasSources || /\b(?:read|padh[ea]|found)\b/i.test(completionEvent),
                      status: event.status || 'success',
                      error: event.error,
                      completionEvent: completionEvent || s.completionEvent,
                    };
                  }
                  return s;
                });

                return {
                  ...prev,
                  workingSteps: updatedSteps,
                };
              });
            } else if (event.type === 'state') {
              if (event.stateType === 'manage_pages' || event.stateType === 'page_management') {
                usedManagePages = true;
              }
              const rawStateText =
                typeof event.data === 'string'
                  ? event.data
                  : (event.data?.message || event.data?.text || '');
              const stateMetaText =
                typeof event.data === 'object' && event.data
                  ? [
                      event.data.toolkit,
                      event.data.platform,
                      event.data.tool,
                      event.data.toolSlug,
                      event.data.query,
                    ]
                      .filter(Boolean)
                      .join(' ')
                  : '';
              const fullStateText = `${rawStateText} ${stateMetaText}`.trim();
              const isMemory = event.stateType === 'remembering' || event.stateType === 'memory' || /remember|yaad/i.test(rawStateText);
              if (isMemory) {
                memoryStartedAt = Date.now();
              }
              updateStreamingMessage((prev) => {
                if (!prev) return prev;
                const isComposioState = isComposioTool(event.stateType) || isComposioTool(fullStateText);
                const nextStateType = isComposioState
                  ? 'composio'
                  : (prev.stateType === 'deep_research' && (!event.stateType || event.stateType === 'thinking'))
                    ? 'deep_research'
                    : (event.stateType || prev.stateType || 'thinking');

                let nextStatus = rawStateText;
                if (isComposioState) {
                  const statePlatform = getComposioPlatform(event.stateType, fullStateText);
                  const prevHasPlatform = Boolean(getComposioPlatform('', prev.status));
                  if (!statePlatform && prev.stateType === 'composio' && prevHasPlatform) {
                    nextStatus = prev.status;
                  } else {
                    nextStatus = getComposioLabel(event.stateType, fullStateText);
                  }
                }

                return {
                  ...prev,
                  status: nextStatus,
                  stateType: nextStateType,
                };
              });
            } else if (event.type === 'thinking' || event.type === 'thought') {
              // Completely ignored. User explicitly does NOT want internal thinking rendered on UI.
            } else if (event.type === 'research_update' || event.type === 'research_start') {
              updateStreamingMessage((prev) => {
                if (!prev) return prev;
                const researchData = event.data || (typeof event.topic === 'string' ? { topic: event.topic } : event);
                const prevSteps = Array.isArray(prev.workingSteps) ? [...prev.workingSteps] : [];

                // 1. Preserve or insert root research topic thought
                if (researchData?.topic && !prevSteps.some((s) => s.type === 'thought' && s.text.includes(researchData.topic))) {
                  if (!prevSteps.some((s) => s.type === 'thought')) {
                    prevSteps.unshift({
                      type: 'thought',
                      text: `Researching: ${researchData.topic}`,
                      timestamp: Date.now(),
                    });
                  }
                }

                // If currentAction is a companion thought (first person sentence), ensure it's recorded as thought
                if (
                  researchData?.currentAction &&
                  /^(?:I am|Main|We are)\b/i.test(researchData.currentAction.trim()) &&
                  !prevSteps.some((s) => s.text === researchData.currentAction.trim())
                ) {
                  prevSteps.push({
                    type: 'thought',
                    text: researchData.currentAction.trim(),
                    timestamp: Date.now(),
                  });
                }

                // 2. In-place merge of structured research steps by ID or title (never wipes out existing thoughts/sources)
                if (Array.isArray(researchData?.steps) && researchData.steps.length > 0) {
                  researchData.steps.forEach((st) => {
                    const existingIdx = prevSteps.findIndex(
                      (s) => s.id === st.id || (s.text === st.title && s.stateType === 'deep_research')
                    );
                    const stepItem = {
                      id: st.id,
                      type: 'execution',
                      text: st.title,
                      stateType: 'deep_research',
                      isLive: st.status === 'in_progress',
                      status: st.status === 'completed' ? 'success' : st.status,
                      timestamp: Date.now(),
                    };

                    if (existingIdx >= 0) {
                      prevSteps[existingIdx] = {
                        ...prevSteps[existingIdx],
                        ...stepItem,
                      };
                    } else {
                      prevSteps.push(stepItem);
                    }
                  });
                }

                return {
                  ...prev,
                  researchData: event.data,
                  stateType: 'deep_research',
                  status: researchData?.currentAction || prev.status,
                  workingSteps: prevSteps,
                };
              });
            } else if (event.type === 'content' || event.type === 'chunk') {
              const text = event.data ?? event.chunk ?? event.content ?? '';
              enqueueStreamContent(text);
            } else if (event.type === 'ask_user') {
              flushQueueImmediately();
              enqueueStreamContent(`\n<interactive_choice>${JSON.stringify(event.data)}</interactive_choice>\n`, true);
            } else if (event.type === 'tasks_updated') {
              invalidateCache('tasks');
              try {
                localStorage.removeItem('noema_kanban_tasks');
              } catch {
                // Ignore localStorage error
              }
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('tasks:refresh'));
              }
              updateStreamingMessage((prev) => {
                if (!prev) return prev;
                const prevSteps = Array.isArray(prev.workingSteps) ? prev.workingSteps : [];
                return {
                  ...prev,
                  workingSteps: [
                    ...prevSteps,
                    { text: 'Updated tasks and kanban board', stateType: 'task_management', timestamp: Date.now() }
                  ],
                };
              });
            } else if (event.type === 'memory_saved') {
              const savedFact = event.data?.fact || event.data;
              const factText = typeof savedFact === 'string' ? savedFact : JSON.stringify(savedFact);
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('auth:memory-updated'));
              }
              const memoryDuration = memoryStartedAt ? Math.max(1, Math.round((Date.now() - memoryStartedAt) / 1000)) : undefined;
              updateStreamingMessage((prev) => {
                if (!prev) return prev;
                const prevSteps = Array.isArray(prev.workingSteps) ? prev.workingSteps : [];
                return {
                  ...prev,
                  memorySaved: true,
                  memoryFact: factText,
                  memoryDuration,
                  isNewMemory: true,
                  workingSteps: [
                    ...prevSteps,
                    { type: 'execution', text: `Updated memory: ${factText}`, stateType: 'memory', timestamp: Date.now() }
                  ],
                };
              });
            } else if (event.type === 'context_status') {
              if (event.data && typeof event.data === 'object') {
                setContextStatus(event.data);
              }
            } else if (event.type === 'done') {
              completedSuccessfully = true;
              await pacer.drain();
              break;
            } else if (event.type === 'error') {
              const errText = event.error || event.data || "Failed to generate response. Please try again.";
              streamError = true;
              setChatError({ message: errText, query: userQuery });
              showToast(errText, "error");
              break;
            }
          }

          if (completedSuccessfully || streamError || signal.aborted) {
            break;
          }

          // Stream hit EOF without an explicit 'done' event: preserve partial text,
          // surface a clear error + Retry banner instead of silently marking complete.
          if (streamingMessageRef.current?.content?.trim() || pacer.getQueueLength() > 0) {
            await pacer.drain();
            streamError = true;
            const incompleteMsg = "Connection interrupted — response may be incomplete.";
            setChatError({ message: incompleteMsg, query: userQuery });
            showToast(incompleteMsg, "error");
            break;
          }

          throw new Error('Stream ended before receiving a response.');
        } catch (err) {
          if (err.name === 'AbortError' || signal.aborted) {
            console.log('Chat generation aborted by user.');
            break;
          }

          attempt++;
          if (attempt <= MAX_RECONNECT_ATTEMPTS && !signal.aborted) {
            console.warn(`[Chat] Connection error, reconnecting (${attempt}/${MAX_RECONNECT_ATTEMPTS})...`, err);

            pacer.abort();
            pacer = makePacer();

            updateStreamingMessage((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                content: '',
                status: `${attempt}/${MAX_RECONNECT_ATTEMPTS} trying to reconnect...`,
                stateType: 'reconnecting',
              };
            });

            // Wait with backoff or wait for 'online' event if offline
            await new Promise((resolve) => {
              let timer = null;
              const cleanup = () => {
                if (timer) clearTimeout(timer);
                window.removeEventListener('online', onOnline);
              };
              const onOnline = () => {
                cleanup();
                resolve();
              };
              window.addEventListener('online', onOnline);

              const delay = !navigator.onLine ? 4000 : 1200 * attempt;
              timer = setTimeout(() => {
                cleanup();
                resolve();
              }, delay);
            });

            if (signal.aborted) break;

            continue;
          } else {
            // All attempts exhausted
            streamError = true;
            console.error('[Chat] All reconnect attempts failed:', err);
            const errText = !navigator.onLine
              ? "No internet connection. Please check your network and try again."
              : (err.message || "Failed to generate response.");
            showToast(errText, "error");
            setChatError({ message: errText, query: userQuery });
            break;
          }
        }
      }
    } finally {
      if (signal.aborted) {
        pacer.abort();
      } else {
        pacer.flushImmediately();
      }
      if (abortControllerRef.current?.signal === signal) {
        abortControllerRef.current = null;
      }
      const stoppedByUser = signal.aborted && !completedSuccessfully;
      setIsStreaming(false);
      setIsResponseWriting(false);
      isResponseWritingRef.current = false;

      if (usedManagePages && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('workspaces:refresh'));
      }

      const finalMsg = streamingMessageRef.current;
      setStreamingMessage(null);
      streamingMessageRef.current = null;

      if (finalMsg) {
        const duration = finalMsg.workingDuration || (finalMsg.startedAt ? Math.max(1, Math.round((Date.now() - finalMsg.startedAt) / 1000)) : 0);
        if (!finalMsg.content.trim()) {
          if (signal.aborted) {
            // User intentionally stopped / paused generation - never treat as failure
            if (finalMsg.workingSteps && finalMsg.workingSteps.length > 0) {
              setMessages((prev) => [...prev, { ...finalMsg, workingDuration: duration, stoppedByUser: true }]);
            }
          } else if (completedSuccessfully) {
            if (finalMsg.workingSteps && finalMsg.workingSteps.length > 0) {
              setMessages((prev) => [...prev, { ...finalMsg, content: '', workingDuration: duration }]);
            } else if (!streamError) {
              setChatError({ message: "LLM failed to generate a response.", query: userQuery });
              setTimeout(() => {
                showToast("LLM failed to generate a response. Please try again.", "error");
              }, 10);
            }
          } else {
            if (!streamError && !signal.aborted) {
              setChatError({ message: "LLM failed to generate a response.", query: userQuery });
              setTimeout(() => {
                showToast("LLM failed to generate a response. Please try again.", "error");
              }, 10);
            }
          }
        } else {
          const isIncomplete = Boolean(streamError && !completedSuccessfully && !stoppedByUser);
          setMessages((prev) => [...prev, { ...finalMsg, workingDuration: duration, stoppedByUser, isIncomplete }]);
        }
      }
    }
  };

  const clearChatError = () => {
    setChatError(null);
  };

  const retryLastMessage = () => {
    if (!chatError?.query || isStreaming) return;
    const failedQuery = chatError.query;
    setChatError(null);

    // Clean up trailing unfulfilled/incomplete assistant message or user message so history stays clean
    const cleanedMessages = [...messages];
    if (
      cleanedMessages.at(-1)?.role === 'assistant' &&
      (!cleanedMessages.at(-1).content.trim() || cleanedMessages.at(-1).isIncomplete)
    ) {
      cleanedMessages.pop();
    }
    if (cleanedMessages.at(-1)?.role === 'user' && cleanedMessages.at(-1).content === failedQuery) {
      cleanedMessages.pop();
    }

    setMessages(() => {
      return cleanedMessages;
    });

    sendMessage(failedQuery, cleanedMessages);
  };

  const loadSession = async (id) => {
    stopGeneration();
    setContextStatus(null);
    try {
      const res = await chatAPI.getHistory(id);
      if (res.data.success) {
        const msgs = res.data.messages || [];
        sessionIdRef.current = id;
        startTransition(() => {
          setSessionId(id);
          setMessages(msgs);
          setNextCursor(res.data.nextCursor || null);
          setHasMore(!!res.data.nextCursor);
          setQuery('');
          setChatError(null);
        });

        const mode = localStorage.getItem('noema-chat-startup-mode') || 'resume';
        if (mode === 'resume') {
          localStorage.setItem('noema-last-chat-session', id);
          try {
            localStorage.setItem('noema-last-chat-messages', JSON.stringify(msgs));
          } catch {
            // Ignore quota or serialize errors
          }
        }
      }
    } catch (err) {
      console.error('Failed to load session:', err);
    }
  };

  // Sync latest chat messages to localStorage when streaming concludes
  useEffect(() => {
    const mode = localStorage.getItem('noema-chat-startup-mode') || 'resume';
    if (mode === 'resume' && !isStreaming && messages.length > 0 && sessionId) {
      localStorage.setItem('noema-last-chat-session', sessionId);
      try {
        localStorage.setItem('noema-last-chat-messages', JSON.stringify(messages));
      } catch (err) {
        console.warn('Could not save chat messages to localStorage', err);
      }
    }
  }, [messages, sessionId, isStreaming]);

  // Background sync on reload to reconcile cache with server state
  useEffect(() => {
    const mode = localStorage.getItem('noema-chat-startup-mode') || 'resume';
    const savedSession = localStorage.getItem('noema-last-chat-session');
    if (mode === 'resume' && savedSession && sessionIdRef.current === savedSession) {
      chatAPI.getHistory(savedSession).then((res) => {
        if (sessionIdRef.current !== savedSession || isStreamingRef.current) {
          return;
        }
        if (res.data?.success && res.data.messages) {
          const nextMsgs = res.data.messages;
          setMessages((prev) => {
            if (sessionIdRef.current !== savedSession || isStreamingRef.current) {
              return prev;
            }
            if (
              prev.length === nextMsgs.length &&
              (prev.length === 0 ||
                (prev[prev.length - 1]?._id === nextMsgs[nextMsgs.length - 1]?._id &&
                  prev[prev.length - 1]?.content === nextMsgs[nextMsgs.length - 1]?.content))
            ) {
              return prev;
            }
            return nextMsgs;
          });
          setNextCursor(res.data.nextCursor || null);
          setHasMore(!!res.data.nextCursor);
          try {
            localStorage.setItem('noema-last-chat-messages', JSON.stringify(nextMsgs));
          } catch {
            // Ignore quota or serialize errors
          }
        }
      }).catch((err) => {
        console.debug('Background sync of last chat session:', err);
      });
    }
  }, []);

  const fetchMoreMessages = async () => {
    if (!hasMore || isLoadingMore || !nextCursor) return;
    setIsLoadingMore(true);
    try {
      const res = await chatAPI.getHistory(sessionId, nextCursor);
      if (res.data.success) {
        setMessages(prev => [...(res.data.messages || []), ...prev]);
        setNextCursor(res.data.nextCursor || null);
        setHasMore(!!res.data.nextCursor);
      }
    } catch (err) {
      console.error('Failed to fetch more messages:', err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const clearChat = () => {
    stopGeneration();
    setMessages([]);
    setStreamingMessage(null);
    streamingMessageRef.current = null;
    setIsResponseWriting(false);
    isResponseWritingRef.current = false;
    setQuery('');
    const nextSessionId = uuidv4();
    sessionIdRef.current = nextSessionId;
    setSessionId(nextSessionId);
    setNextCursor(null);
    setHasMore(false);
    setChatError(null);
    setContextStatus(null);
    localStorage.removeItem('noema-last-chat-session');
    localStorage.removeItem('noema-last-chat-messages');
    localStorage.removeItem('noema-chat-draft:new');
  };

  const contextValue = useMemo(() => ({
    messages,
    query,
    setQuery,
    isStreaming,
    isResponseWriting,
    contextStatus,
    isRightChatOpen,
    setIsRightChatOpen,
    selectedModel,
    setSelectedModel: updateSelectedModel,
    isThinking,
    setIsThinking: updateIsThinking,
    sendMessage,
    stopGeneration,
    clearChat,
    loadSession,
    fetchMoreMessages,
    isLoadingMore,
    hasMore,
    sessionId,
    chatError,
    clearChatError,
    retryLastMessage,
    chatStartupMode,
    setChatStartupMode: updateChatStartupMode
  }), [
    messages,
    query,
    isStreaming,
    isResponseWriting,
    contextStatus,
    isRightChatOpen,
    selectedModel,
    isThinking,
    sendMessage,
    stopGeneration,
    loadSession,
    fetchMoreMessages,
    isLoadingMore,
    hasMore,
    sessionId,
    chatError,
    retryLastMessage,
    chatStartupMode
  ]);

  return (
    <ChatContext.Provider value={contextValue}>
      <ChatStreamContext.Provider value={streamingMessage}>
        {children}
      </ChatStreamContext.Provider>
    </ChatContext.Provider>
  );
};
