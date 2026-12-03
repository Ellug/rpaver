"use client";

import type { CSSProperties, KeyboardEvent } from "react";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import app from "@/libs/firebaseApp";
import {
  getDatabase,
  limitToLast,
  onValue,
  orderByChild,
  push,
  query,
  ref,
  serverTimestamp,
  set,
} from "firebase/database";

import { ArrowDown, MessageCircle, Paperclip, Send, Sparkles } from "lucide-react";

type ChatMessage = {
  id: string;
  text: string;
  uid: string;
  name: string;
  picture?: string;
  createdAt: number;
};

const rtdb = getDatabase(app);
const MAX_MESSAGE_LENGTH = 500;
const GROUP_WINDOW_MS = 5 * 60 * 1000;
const DEFAULT_AVATAR =
  "https://firebasestorage.googleapis.com/v0/b/rp-encyclopedia.appspot.com/o/profilePictures%2FYDW4AGtVZNNxOYznMc2m0DFoxlF2?alt=media&token=248ffc43-c07a-4e88-98e6-713c8394bb33";
const QUICK_PHRASES = ["안녕하세요!", "오늘 뭐해요?", "새 소식 공유해요", "반가워요!"];

const chatTheme = {
  "--chat-accent": "#FEE500",
  "--chat-accent-strong": "#FFD84D",
  "--chat-surface": "#0f1115",
  "--chat-surface-soft": "#151a22",
  "--chat-bubble": "#1c212b",
  "--chat-ink": "#121212",
  "--chat-muted": "#9aa0a6",
} as CSSProperties;

const chatWallpaper: CSSProperties = {
  backgroundImage:
    "radial-gradient(620px circle at 10% 10%, rgba(254, 229, 0, 0.08), transparent 52%), radial-gradient(520px circle at 90% 25%, rgba(16, 185, 129, 0.08), transparent 58%), linear-gradient(180deg, rgba(15, 17, 21, 0.85), rgba(15, 17, 21, 0.95))",
};

const chatTime = new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit" });
const chatDate = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric", month: "long", day: "numeric", weekday: "short",
});

const isSameDay = (first: number, second: number) => {
  if (!first || !second) return false;
  const firstDate = new Date(first);
  const secondDate = new Date(second);
  return (
    firstDate.getFullYear() === secondDate.getFullYear() &&
    firstDate.getMonth() === secondDate.getMonth() &&
    firstDate.getDate() === secondDate.getDate()
  );
};

const ChatMessages = memo(function ChatMessages({ messages, uid }: { messages: ChatMessage[]; uid?: string }) {
  return messages.length === 0 ? (
    <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-8 text-center text-sm text-white/70">
      아직 메시지가 없어요. 첫 인사를 보내보세요!
    </div>
  ) : (
    messages.map((chat, index) => {
      const prev = messages[index - 1];
      const showDate = !prev || !isSameDay(prev.createdAt, chat.createdAt);
      const isOwn = chat.uid === uid;
      const showMeta =
        !prev ||
        prev.uid !== chat.uid ||
        chat.createdAt - prev.createdAt > GROUP_WINDOW_MS;

      const timeLabel = chat.createdAt ? chatTime.format(chat.createdAt) : "";
      const avatarSrc = chat.picture || DEFAULT_AVATAR;

      return (
        <div key={chat.id} className="flex flex-col gap-2">
          {showDate && (
            <div className="flex items-center gap-3 text-[11px] text-white/45">
              <span className="h-px flex-1 bg-white/10" />
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">
                {chat.createdAt ? chatDate.format(chat.createdAt) : ""}
              </span>
              <span className="h-px flex-1 bg-white/10" />
            </div>
          )}

          {isOwn ? (
            <div className="flex items-end justify-end gap-2">
              <span className="text-[11px] text-white/45">
                {timeLabel}
              </span>
              <div className="flex max-w-[75%] flex-col items-end">
                <div className="rounded-2xl rounded-br-md bg-[var(--chat-accent)] px-4 py-2 text-[var(--chat-ink)] shadow-sm shadow-black/20">
                  <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
                    {chat.text}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div
              className={`flex items-end gap-3 ${
                showMeta ? "pl-0" : "pl-11"
              }`}
            >
              {showMeta && (
                <img
                  src={avatarSrc}
                  alt={chat.name}
                  loading="lazy"
                  className="h-9 w-9 rounded-full border border-white/10 object-cover"
                />
              )}
              <div className="flex max-w-[75%] flex-col items-start">
                {showMeta && (
                  <span className="mb-1 text-xs text-white/60">
                    {chat.name}
                  </span>
                )}
                <div className="rounded-2xl rounded-bl-md bg-[var(--chat-bubble)] px-4 py-2 text-white shadow-sm shadow-black/20">
                  <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
                    {chat.text}
                  </p>
                </div>
              </div>
              <span className="text-[11px] text-white/45">
                {timeLabel}
              </span>
            </div>
          )}
        </div>
      );
    })
  );
});

export default function ChatPage() {
  const { userData, loading } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [readFailed, setReadFailed] = useState(false);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const authUid = userData?.uid;
  const [sendError, setSendError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const initialScrollRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const messagesQuery = query(
      ref(rtdb, "publicChat/messages"),
      orderByChild("createdAt"),
      limitToLast(200)
    );

    return onValue(messagesQuery, (snapshot) => {
      const data = snapshot.val();

      if (!data) {
        setMessages([]);
        return;
      }

      const entries = Object.entries(data) as [string, Record<string, unknown>][];
      const nextMessages = entries
        .map(([id, value]) => {
          const createdAt =
            typeof value?.createdAt === "number" ? value.createdAt : Date.now();
          return {
            id,
            text: typeof value?.text === "string" ? value.text : "",
            uid: typeof value?.uid === "string" ? value.uid : "",
            name: typeof value?.name === "string" ? value.name : "익명",
            picture: typeof value?.picture === "string" ? value.picture : "",
            createdAt,
          };
        })
        .filter((entry) => entry.text.trim().length > 0)
        .sort((a, b) => a.createdAt - b.createdAt);

      setMessages(nextMessages);
    }, () => setReadFailed(true));
  }, []);

  useEffect(() => {
    return onValue(ref(rtdb, ".info/connected"), (snapshot) => {
      setConnected(Boolean(snapshot.val()));
    });
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const list = listRef.current;
    if (list) list.scrollTo({ top: list.scrollHeight, behavior });
  }, []);

  useEffect(() => {
    if (!isAtBottom) return;
    if (!initialScrollRef.current) {
      scrollToBottom("auto");
      initialScrollRef.current = true;
      return;
    }
    scrollToBottom();
  }, [messages, isAtBottom, scrollToBottom]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "0px";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 140)}px`;
  }, [message]);

  const handleScroll = () => {
    const list = listRef.current;
    if (!list) return;
    const gap = list.scrollHeight - list.scrollTop - list.clientHeight;
    setIsAtBottom(gap < 80);
  };

  const handleSend = async () => {
    if (!userData || !authUid || sending || !connected) {
      if (!authUid) {
        setSendError("로그인 상태를 확인 중입니다. 잠시 후 다시 시도해주세요.");
      }
      return;
    }
    const trimmed = message.trim();
    if (!trimmed) return;

    setSending(true);
    setSendError(null);
    try {
      const newMessageRef = push(ref(rtdb, "publicChat/messages"));
      await set(newMessageRef, {
        text: trimmed,
        uid: authUid,
        name: userData.name || "익명",
        picture: userData.picture || "",
        createdAt: serverTimestamp(),
      });
      setMessage("");
      setIsAtBottom(true);
      scrollToBottom("smooth");
    } catch (error) {
      console.error("🔥 메시지 전송 실패:", error);
      setSendError("권한 오류가 발생했습니다. DB 규칙 또는 App Check를 확인해주세요.");
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      handleSend();
    }
  };

  const canSend = Boolean(message.trim()) && !sending && connected && Boolean(authUid);
  const applyQuickPhrase = (phrase: string) => {
    setMessage(phrase);
    textareaRef.current?.focus();
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black text-white">
        <div className="flex items-center gap-3 text-sm text-white/70">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          채팅 연결 중...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white" style={chatTheme}>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pb-12 pt-6">
        <div
          className={`flex flex-col gap-2 transition-all duration-700 ${
            mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
          }`}
        >
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--chat-accent)] text-[var(--chat-ink)] shadow-lg shadow-black/40">
              <MessageCircle className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-white/50">
                Public Lounge
              </p>
              <h1 className="text-2xl font-semibold">공용 채팅 라운지</h1>
            </div>
          </div>
          <p className="max-w-2xl text-sm text-white/60">
            모두가 함께 이야기하는 실시간 채팅 공간입니다. 카카오톡 감성의
            말풍선과 부드러운 흐름으로 가볍게 소식을 나눠보세요.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
          <section
            className={`relative flex h-[72dvh] min-h-96 flex-col overflow-hidden rounded-[28px] border border-white/10 bg-[var(--chat-surface)] shadow-[0_30px_80px_-60px_rgba(0,0,0,0.9)] transition-all duration-700 delay-150 ${
              mounted ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
            }`}
          >
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/5 text-[var(--chat-accent)]">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">실시간 채팅</h2>
                  <p className="text-xs text-white/60">
                    최근 메시지 {messages.length}개 표시 중
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-white/60">
                <span
                  className={`h-2 w-2 rounded-full ${
                    connected ? "bg-emerald-400" : "bg-rose-400"
                  }`}
                />
                {connected ? "라이브 연결됨" : "연결 대기 중"}
              </div>
            </header>

            <div className="relative min-h-0 flex-1">
              <div
                ref={listRef}
                onScroll={handleScroll}
                className="h-full overflow-y-auto px-5 py-6 text-sm"
                style={chatWallpaper}
              >
                <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
                  <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-white/70 backdrop-blur">
                    <div className="mb-1 flex items-center gap-2 text-[11px] uppercase tracking-[0.25em] text-white/50">
                      <Sparkles className="h-3 w-3" />
                      Notice
                    </div>
                    <p>
                      서로 존중하며 대화해 주세요. 스포일러나 민감한 내용은
                      가급적 자제해요.
                    </p>
                  </div>

                  {readFailed ? <p role="alert">메시지를 불러오지 못했습니다.</p> :
                    <ChatMessages messages={messages} uid={authUid} />}
                </div>
              </div>

              {!isAtBottom && (
                <button
                  type="button"
                  onClick={() => {
                    setIsAtBottom(true);
                    scrollToBottom("smooth");
                  }}
                  className="absolute bottom-4 right-6 flex items-center gap-2 rounded-full bg-[var(--chat-accent)] px-4 py-2 text-xs font-semibold text-[var(--chat-ink)] shadow-lg shadow-black/30 transition hover:-translate-y-0.5"
                >
                  새 메시지로 이동
                  <ArrowDown className="h-4 w-4" />
                </button>
              )}
            </div>

            <footer className="shrink-0 border-t border-white/10 bg-[var(--chat-surface-soft)]/95 px-4 py-3 backdrop-blur">
              <div className="flex flex-col gap-3">
                <div className="flex items-end gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="첨부"
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/70 transition hover:bg-white/10"
                    >
                      <Paperclip className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex-1 rounded-2xl border border-white/10 bg-black/40 px-4 py-3">
                    <textarea
                      ref={textareaRef}
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      onKeyDown={handleKeyDown}
                      maxLength={MAX_MESSAGE_LENGTH}
                      rows={1}
                      placeholder="메시지를 입력하세요..."
                      className="h-6 w-full resize-none bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
                    />
                  <div className="mt-2 flex items-center justify-between text-[11px] text-white/50">
                    <span>Enter 전송 · Shift+Enter 줄바꿈</span>
                    <span>
                      {message.length}/{MAX_MESSAGE_LENGTH}
                    </span>
                  </div>
                  {sendError && (
                    <p className="mt-2 text-[11px] text-rose-300">{sendError}</p>
                  )}
                </div>

                  <button
                    type="button"
                    aria-label="메시지 전송"
                    onClick={handleSend}
                    disabled={!canSend}
                    className={`flex h-12 w-12 items-center justify-center rounded-full text-[var(--chat-ink)] transition ${
                      canSend
                        ? "bg-[var(--chat-accent)] shadow-lg shadow-black/30 hover:scale-[1.02]"
                        : "cursor-not-allowed bg-white/10 text-white/30"
                    }`}
                  >
                    <Send className="h-5 w-5" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {QUICK_PHRASES.map((phrase) => (
                    <button
                      key={phrase}
                      type="button"
                      onClick={() => applyQuickPhrase(phrase)}
                      className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-white/70 transition hover:bg-white/10"
                    >
                      {phrase}
                    </button>
                  ))}
                </div>
              </div>
            </footer>
          </section>

          <aside
            className={`flex flex-col gap-4 transition-all duration-700 delay-300 ${
              mounted ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
            }`}
          >
            <div className="rounded-3xl border border-white/10 bg-[var(--chat-surface)] p-5">
              <p className="text-xs uppercase tracking-[0.3em] text-white/40">
                My Profile
              </p>
              <div className="mt-4 flex items-center gap-3">
                <img
                  src={userData?.picture || DEFAULT_AVATAR}
                  alt={userData?.name || "프로필"}
                  className="h-12 w-12 rounded-2xl border border-white/10 object-cover"
                />
                <div>
                  <p className="text-sm font-semibold">
                    {userData?.name || "익명 사용자"}
                  </p>
                  <p className="text-xs text-white/50">
                    {userData?.email || "로그인이 필요합니다"}
                  </p>
                </div>
              </div>
              <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/60">
                {connected ? "실시간 연결 상태입니다." : "연결이 불안정합니다."}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-[var(--chat-surface)] p-5">
              <p className="text-xs uppercase tracking-[0.3em] text-white/40">
                Chat Guide
              </p>
              <div className="mt-3 space-y-3 text-sm text-white/70">
                <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                  존중과 배려를 기본으로 대화해 주세요.
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                  길게 공유할 내용은 줄바꿈으로 가독성을 맞춰주세요.
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                  최신 소식은 짧고 명확하게 전달하는 것이 좋아요.
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
