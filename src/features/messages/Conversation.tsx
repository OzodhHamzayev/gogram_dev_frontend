import { skipToken, useInfiniteQuery, useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, Check, ChevronDown, ChevronUp, Clock, Ellipsis, LoaderCircle, MessageCircle, RotateCcw, Search, X } from 'lucide-react';
import { Fragment, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { service, type Chat, type Message, type SendMessageInput, type User } from '@/shared/api';
import { keys } from '@/shared/api/queryKeys';
import { uzbekMonths } from '@/shared/i18n/dates';
import { Avatar } from '@/shared/ui/Avatar';
import { MessageComposer } from './MessageComposer';
import { liveMessageKey, mergeIncomingMessage, updateSentPreview } from './message-cache';
import './conversation.css';

interface ConversationProps {
  chat: Chat;
  viewer: User;
  onBack: () => void;
}

interface DraftMessage extends SendMessageInput {
  createdAt: string;
}

type TimelineMessage = Message & { sendStatus?: 'pending' | 'error' };

function sameDay(first: string, second: string) {
  return new Date(first).toDateString() === new Date(second).toDateString();
}

function isGroup(previous: Message | undefined, current: Message | undefined) {
  if (!previous || !current || previous.senderId !== current.senderId) return false;
  const gap = Date.parse(current.createdAt) - Date.parse(previous.createdAt);
  return gap < 5 * 60_000 && sameDay(previous.createdAt, current.createdAt);
}

function findMessage(scroller: HTMLElement, id: string): HTMLElement | null {
  return scroller.querySelector(`[data-message-id="${CSS.escape(id)}"]`);
}

function statusLabel(person: User, translate: (key: string) => string) {
  if (person.online === undefined) return translate('conversationStatus');
  return translate(person.online ? 'conversationOnline' : 'conversationOffline');
}

export function Conversation(props: ConversationProps) {
  return <ConversationContent key={props.chat.id} {...props} />;
}

function ConversationContent({ chat, viewer, onBack }: ConversationProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage || i18n.language || 'uz';
  const queryClient = useQueryClient();
  const scroller = useRef<HTMLDivElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ id: string; offset: number; pageCount: number } | null>(null);
  const lastMessage = useRef<string | undefined>(undefined);
  const keepAtLatest = useRef(true);
  const searchToggle = useRef<HTMLButtonElement>(null);
  const detailsId = useId();
  const searchId = useId();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [selectedMatchId, setSelectedMatchId] = useState<string>();

  const history = useInfiniteQuery({
    queryKey: keys.messages(chat.id),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => service.listMessages(chat.id, pageParam ?? undefined),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    networkMode: 'always',
  });
  const arrivals = useQuery<Message[]>({ queryKey: liveMessageKey(chat.id), queryFn: skipToken }).data;
  const mutationKey = ['send-message', viewer.id, chat.id];
  const send = useMutation({
    mutationKey,
    mutationFn: (draft: DraftMessage) => service.sendMessage(chat.id, {
      text: draft.text,
      clientId: draft.clientId,
    }),
    networkMode: 'always',
    retry: false,
    onSuccess: (message) => {
      mergeIncomingMessage(queryClient, message);
      updateSentPreview(queryClient, message);
    },
  });
  const attempts = useMutationState({
    filters: { mutationKey, exact: true },
    select: ({ state }) => ({
      draft: state.variables as DraftMessage | undefined,
      status: state.status,
    }),
  });
  const pages = history.data?.pages;
  const timeline = useMemo(() => {
    const messages = new Map<string, TimelineMessage>();
    const sentClientIds = new Set<string>();
    for (const message of [...(arrivals ?? []), ...(pages ?? []).flatMap((page) => page.messages)]) {
      messages.set(message.id, message);
      if (message.clientId) sentClientIds.add(message.clientId);
    }
    const recentAttempts = new Map(attempts.flatMap((attempt) => attempt.draft ? [[attempt.draft.clientId, attempt]] : []));
    for (const [clientId, { draft, status }] of recentAttempts) {
      if (!draft || sentClientIds.has(clientId) || (status !== 'pending' && status !== 'error')) continue;
      const id = `pending-${clientId}`;
      messages.set(id, { ...draft, id, chatId: chat.id, senderId: viewer.id, sendStatus: status });
    }
    return Array.from(messages.values()).sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt));
  }, [arrivals, attempts, pages, chat.id, viewer.id]);
  const pageCount = pages?.length ?? 0;
  const latest = timeline.at(-1);
  const latestState = latest ? `${latest.id}:${latest.sendStatus ?? 'sent'}` : undefined;
  const searchQuery = searchText.trim().toLocaleLowerCase(locale);
  const matchIds = useMemo(() => new Set(searchQuery ? timeline
    .filter((message) => message.text.toLocaleLowerCase(locale).includes(searchQuery))
    .map((message) => message.id) : []), [locale, searchQuery, timeline]);
  const timeFormat = useMemo(() => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }), [locale]);
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }), [locale]);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const savedAnchor = anchor.current;
    if (savedAnchor && pageCount > savedAnchor.pageCount) {
      const message = findMessage(element, savedAnchor.id);
      if (message) {
        const target = element.scrollTop + message.getBoundingClientRect().top - element.getBoundingClientRect().top - savedAnchor.offset;
        const missingSpace = Math.ceil(target - (element.scrollHeight - element.clientHeight));
        if (missingSpace > 0 && thread.current) {
          // An initially short thread needs to keep its empty space below the last message.
          const previousSpace = Number.parseFloat(thread.current.style.getPropertyValue('--conversation-trailing-space')) || 0;
          thread.current.style.setProperty('--conversation-trailing-space', `${previousSpace + missingSpace}px`);
        }
        element.scrollTop = target;
      }
      anchor.current = null;
    } else if (lastMessage.current !== latestState && keepAtLatest.current) {
      thread.current?.style.removeProperty('--conversation-trailing-space');
      element.scrollTop = element.scrollHeight;
    }
    lastMessage.current = latestState;
  }, [latestState, pageCount]);

  function loadOlder() {
    const element = scroller.current;
    if (element) {
      const top = element.getBoundingClientRect().top;
      const firstVisible = Array.from(element.querySelectorAll<HTMLElement>('[data-message-id]'))
        .find((message) => message.getBoundingClientRect().bottom > top);
      const id = firstVisible?.dataset.messageId;
      if (id && firstVisible) anchor.current = { id, offset: firstVisible.getBoundingClientRect().top - top, pageCount };
    }
    void history.fetchNextPage().then((result) => {
      if (result.isFetchNextPageError) anchor.current = null;
    });
  }

  function sendMessage(text: string) {
    keepAtLatest.current = true;
    const latestTime = latest ? Date.parse(latest.createdAt) + 1 : 0;
    const createdAt = new Date(Math.max(Date.now(), latestTime)).toISOString();
    send.mutate({ text, clientId: crypto.randomUUID(), createdAt });
  }

  function searchStep(step: 1 | -1) {
    const ordered = [...matchIds];
    if (!ordered.length) return;
    const current = selectedMatchId ? ordered.indexOf(selectedMatchId) : -1;
    const id = ordered[(current === -1 && step < 0 ? ordered.length - 1 : (current + step + ordered.length) % ordered.length)];
    setSelectedMatchId(id);
    if (scroller.current) findMessage(scroller.current, id)?.scrollIntoView({ block: 'nearest' });
  }

  function closeSearch() {
    setSearchOpen(false);
    setSearchText('');
    setSelectedMatchId(undefined);
    searchToggle.current?.focus();
  }

  function dateLabel(date: string) {
    const value = new Date(date);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (value.toDateString() === new Date().toDateString()) return t('conversationToday');
    if (value.toDateString() === yesterday.toDateString()) return t('conversationYesterday');
    if (locale === 'uz') return `${value.getDate()}-${uzbekMonths[value.getMonth()]}, ${value.getFullYear()}`;
    return dateFormat.format(value);
  }

  const person = chat.person;
  return (
    <section className="conversation" aria-label={person.displayName}>
      <header className="conversation__header">
        <button className="conversation__icon conversation__back" type="button" aria-label={t('conversationBack')} onClick={onBack}>
          <ArrowLeft size={20} strokeWidth={1.9} />
        </button>
        <Avatar person={person} size={43} />
        <div className="conversation__peer">
          <h2>{person.displayName}</h2>
          <p className={person.online ? 'conversation__presence conversation__presence--online' : 'conversation__presence'}>
            {person.online && <span aria-hidden="true" />}
            {statusLabel(person, t)}
          </p>
        </div>
        <div className="conversation__header-actions">
          <button
            ref={searchToggle}
            className="conversation__icon"
            type="button"
            title={t('conversationSearch')}
            aria-label={t('conversationSearch')}
            aria-expanded={searchOpen}
            aria-controls={searchOpen ? searchId : undefined}
            onClick={() => searchOpen ? closeSearch() : setSearchOpen(true)}
          >
            <Search size={20} strokeWidth={1.8} />
          </button>
          <details
            className="conversation__details"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') event.currentTarget.open = false;
            }}
          >
            <summary className="conversation__icon" title={t('conversationMore')} aria-label={t('conversationMore')} aria-controls={detailsId}>
              <Ellipsis size={23} strokeWidth={2} />
            </summary>
            <div id={detailsId} className="conversation__details-card">
              <Avatar person={person} size={40} />
              <div>
                <strong>{person.displayName}</strong>
                <p>{person.email || statusLabel(person, t)}</p>
              </div>
            </div>
          </details>
        </div>
      </header>

      {searchOpen && (
        <form
          id={searchId}
          className="conversation__search"
          role="search"
          aria-label={t('conversationSearch')}
          onSubmit={(event) => { event.preventDefault(); searchStep(1); }}
          onKeyDown={(event) => { if (event.key === 'Escape') closeSearch(); }}
        >
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            autoFocus
            aria-label={t('conversationSearchPlaceholder')}
            placeholder={t('conversationSearchPlaceholder')}
            value={searchText}
            onChange={(event) => { setSearchText(event.target.value); setSelectedMatchId(undefined); }}
          />
          {searchQuery && (
            <span className="conversation__search-count" role="status">
              {matchIds.size ? t('conversationSearchCount', { count: matchIds.size }) : t('conversationSearchEmpty')}
            </span>
          )}
          <button type="button" className="conversation__icon" aria-label={t('conversationSearchPrevious')} disabled={!matchIds.size} onClick={() => searchStep(-1)}>
            <ChevronUp size={17} />
          </button>
          <button type="submit" className="conversation__icon" aria-label={t('conversationSearchNext')} disabled={!matchIds.size}>
            <ChevronDown size={17} />
          </button>
          <button type="button" className="conversation__icon" aria-label={t('conversationSearchClose')} onClick={closeSearch}>
            <X size={17} />
          </button>
        </form>
      )}

      <div
        ref={scroller}
        className="conversation__scroll"
        tabIndex={0}
        aria-label={t('conversationHistory')}
        onScroll={(event) => {
          const element = event.currentTarget;
          keepAtLatest.current = element.scrollHeight - element.scrollTop - element.clientHeight < 100;
        }}
      >
        {history.isPending && !timeline.length && (
          <div className="conversation__state" role="status">
            <LoaderCircle className="conversation__spinner" size={26} />
            <p>{t('conversationLoading')}</p>
          </div>
        )}
        {history.isError && !history.data && (
          <div className={`conversation__state${timeline.length ? ' conversation__state--compact' : ''}`} role="alert">
            <div className="conversation__state-icon"><AlertCircle size={23} /></div>
            <h3>{t('conversationHistoryError')}</h3>
            <p>{t('conversationHistoryErrorHint')}</p>
            <button type="button" className="conversation__older" onClick={() => void history.refetch()}>{t('conversationRetry')}</button>
          </div>
        )}
        {history.isSuccess && !timeline.length && (
          <div className="conversation__state">
            <div className="conversation__state-icon"><MessageCircle size={23} /></div>
            <h3>{t('conversationEmpty')}</h3>
            <p>{t('conversationEmptyHint')}</p>
          </div>
        )}
        {!!timeline.length && (
          <div className="conversation__thread" ref={thread}>
            {history.hasNextPage && (
              <div className="conversation__pager">
                {history.isFetchNextPageError && <span role="alert">{t('conversationOlderError')}</span>}
                <button className="conversation__older" type="button" disabled={history.isFetching} onClick={loadOlder}>
                  {history.isFetchingNextPage ? <LoaderCircle className="conversation__spinner" size={13} /> : <ChevronUp size={13} />}
                  {t(history.isFetchingNextPage ? 'conversationLoading' : 'conversationOlder')}
                </button>
              </div>
            )}
            <div role="log" aria-label={t('conversationHistory')}>
              {timeline.map((message, index) => {
                const previous = timeline[index - 1];
                const next = timeline[index + 1];
                const dayStarts = !previous || !sameDay(previous.createdAt, message.createdAt);
                const outgoing = message.senderId === viewer.id;
                const groupedAfter = isGroup(previous, message);
                const groupedBefore = isGroup(message, next);
                const rowClass = [
                  'conversation__row',
                  outgoing ? 'conversation__row--outgoing' : 'conversation__row--incoming',
                  groupedAfter ? 'conversation__row--continuation' : '',
                  groupedBefore ? 'conversation__row--connected' : '',
                  dayStarts ? 'conversation__row--first' : '',
                ].filter(Boolean).join(' ');
                const time = timeFormat.format(new Date(message.createdAt));
                const deliveryLabel = t(message.sendStatus === 'pending' ? 'conversationSending' : message.sendStatus === 'error' ? 'conversationFailed' : 'conversationSent');
                return (
                  <Fragment key={message.id}>
                    {dayStarts && <div className="conversation__date"><span>{dateLabel(message.createdAt)}</span></div>}
                    <article className={rowClass} data-message-id={message.id}>
                      {!outgoing && (
                        <div className="conversation__row-avatar" aria-hidden="true">
                          {!groupedBefore && <Avatar person={person} size={28} />}
                        </div>
                      )}
                      <div className="conversation__bubble-wrap">
                        <div className="conversation__bubble" data-match={matchIds.has(message.id) ? (selectedMatchId === message.id ? 'selected' : 'match') : undefined}>
                          <span className="conversation__bubble-text" dir="auto">{message.text}</span>
                          <span className="conversation__bubble-meta">
                            <time dateTime={message.createdAt}>{time}</time>
                            {outgoing && (
                              <span className="conversation__delivery" title={deliveryLabel} aria-label={deliveryLabel}>
                                {message.sendStatus === 'pending' ? <Clock size={13} /> : message.sendStatus === 'error' ? <AlertCircle size={13} /> : <Check size={14} strokeWidth={2.3} />}
                              </span>
                            )}
                          </span>
                        </div>
                        {message.sendStatus === 'error' && (
                          <button
                            type="button"
                            className="conversation__retry"
                            onClick={() => {
                              if (message.clientId) send.mutate({
                                text: message.text,
                                clientId: message.clientId,
                                createdAt: message.createdAt,
                              });
                            }}
                          >
                            <RotateCcw size={12} /> {t('conversationRetry')}
                          </button>
                        )}
                      </div>
                    </article>
                  </Fragment>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <MessageComposer onSend={sendMessage} />
    </section>
  );
}
