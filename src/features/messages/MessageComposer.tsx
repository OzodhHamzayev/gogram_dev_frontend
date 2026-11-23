import { Send, Smile } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const emojis = ['😊', '🙌', '👍', '❤️', '✨', '👏', '😂', '🎉'];

export function MessageComposer({ onSend }: { onSend: (text: string) => void }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const hintId = useId();
  const emojiId = useId();

  function submitMessage() {
    const text = draft.trim();
    if (!text) return;
    onSend(text);
    setDraft('');
    setEmojiOpen(false);
    textarea.current?.focus();
  }

  function insertEmoji(emoji: string) {
    const input = textarea.current;
    if (!input) return;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    setDraft(`${draft.slice(0, start)}${emoji}${draft.slice(end)}`);
    setEmojiOpen(false);
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }

  return (
    <footer className="conversation__footer">
      <div className="conversation__footer-inner">
        <form
          className="conversation__composer"
          onSubmit={(event) => {
            event.preventDefault();
            submitMessage();
          }}
        >
          <div
            className="conversation__emoji-wrap"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setEmojiOpen(false);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && emojiOpen) {
                setEmojiOpen(false);
                toggle.current?.focus();
              }
            }}
          >
            <button
              className="conversation__emoji-toggle"
              type="button"
              title={t('conversationAddEmoji')}
              aria-label={t('conversationAddEmoji')}
              aria-expanded={emojiOpen}
              aria-controls={emojiOpen ? emojiId : undefined}
              ref={toggle}
              onClick={() => setEmojiOpen((open) => !open)}
            >
              <Smile size={22} strokeWidth={1.8} />
            </button>
            {emojiOpen && (
              <div className="conversation__emoji-picker" id={emojiId}>
                {emojis.map((emoji) => (
                  <button type="button" key={emoji} onClick={() => insertEmoji(emoji)}>{emoji}</button>
                ))}
              </div>
            )}
          </div>
          <textarea
            ref={textarea}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
              event.preventDefault();
              submitMessage();
            }}
            aria-label={t('conversationComposer')}
            aria-describedby={hintId}
            placeholder={t('conversationComposer')}
            rows={1}
          />
          <button
            className="conversation__send"
            type="submit"
            title={t('conversationSend')}
            aria-label={t('conversationSend')}
            disabled={!draft.trim()}
          >
            <Send size={19} strokeWidth={1.9} />
          </button>
        </form>
        <p id={hintId} className="conversation__composer-hint">
          <span><kbd>Enter</kbd> {t('conversationSendHint')}</span>
          <span className="conversation__hint-dot" aria-hidden="true" />
          <span><kbd>Shift + Enter</kbd> {t('conversationNewLineHint')}</span>
        </p>
      </div>
    </footer>
  );
}
