import { useEffect, useRef, useState } from "react";
import {
  auth,
  googleProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "./firebase";
import { apiRequest } from "./api";
import { useRoomMessages } from "./useRoomMessages";

const ROOMS = [
  {
    id: "community-appeal-hub",
    name: "Community Appeal Hub",
    description: "Share evidence and follow community verification.",
    kind: "community",
  },
  {
    id: "hen-ho-nhung-khong-yeu",
    name: "Hẹn hò nhưng không yêu",
    description: "Coordinate plans, updates, and alerts.",
    kind: "tactical",
  },
];

function formatTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

function Message({ message }) {
  const metadata = message.metadata || {};
  return (
    <article className="message-card">
      <div className="message-meta">
        <strong>{message.sender?.displayName || "Community member"}</strong>
        <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
      </div>
      <p>{message.text}</p>
      <div className="message-tags">
        {metadata.verificationStatus && (
          <span className={`tag status-${metadata.verificationStatus}`}>
            {metadata.verificationStatus}
          </span>
        )}
        {metadata.tag && <span className="tag">{metadata.tag}</span>}
        {metadata.evidenceUrl && (
          <a href={metadata.evidenceUrl} target="_blank" rel="noreferrer">
            View evidence <span aria-hidden="true">↗</span>
          </a>
        )}
      </div>
    </article>
  );
}

function SignInScreen({ onSignIn, busy, error }) {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="brand-mark" aria-hidden="true">R</div>
        <p className="eyebrow">ROOMLINE · COMMUNITY CHAT</p>
        <h1>Good conversations start here.</h1>
        <p className="muted">Sign in to join either of the two community rooms.</p>
        {error && <p className="error-message" role="alert">{error}</p>}
        <button className="button button-primary sign-in-button" onClick={onSignIn} disabled={busy}>
          <span className="google-mark" aria-hidden="true">G</span>
          {busy ? "Connecting…" : "Continue with Google"}
        </button>
        <p className="privacy-note">Your account is used only to authenticate chat requests.</p>
      </div>
    </main>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [roomId, setRoomId] = useState(ROOMS[0].id);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [text, setText] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [verificationStatus, setVerificationStatus] = useState("pending");
  const [tag, setTag] = useState("plan");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const inputRef = useRef(null);
  const drawerTriggerRef = useRef(null);
  const drawerRef = useRef(null);
  const room = ROOMS.find((item) => item.id === roomId) || ROOMS[0];
  const { messages, setMessages, error: messagesError, setError: setMessagesError } =
    useRoomMessages(roomId, user);

  useEffect(() => onAuthStateChanged(auth, (nextUser) => {
    setUser(nextUser);
    setAuthLoading(false);
  }), []);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        drawerTriggerRef.current?.focus();
      } else if (event.key === "Tab") {
        const focusable = drawerRef.current?.querySelectorAll("button:not(:disabled)");
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    drawerRef.current?.querySelector("button")?.focus();
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [drawerOpen]);

  async function handleSignIn() {
    setBusy(true);
    setAuthError("");
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(error.message || "Google sign-in could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSendError("");
    setSending(true);
    try {
      const metadata = room.kind === "community"
        ? {
            ...(evidenceUrl.trim() ? { evidenceUrl: evidenceUrl.trim() } : {}),
            verificationStatus,
          }
        : { tag };
      const result = await apiRequest(`/api/rooms/${encodeURIComponent(roomId)}/messages`, user, {
        method: "POST",
        body: JSON.stringify({ text, metadata }),
      });
      setMessages((current) =>
        current.some((message) => message.id === result.message.id)
          ? current
          : [...current, result.message].sort(
              (left, right) => new Date(left.createdAt) - new Date(right.createdAt),
            ),
      );
      setText("");
      setEvidenceUrl("");
      inputRef.current?.focus();
    } catch (error) {
      setSendError(error.message);
    } finally {
      setSending(false);
    }
  }

  function chooseRoom(nextRoomId) {
    setRoomId(nextRoomId);
    setDrawerOpen(false);
    setText("");
    setSendError("");
    if (drawerOpen) drawerTriggerRef.current?.focus();
  }

  if (authLoading) {
    return <main className="auth-page"><p role="status">Loading your account…</p></main>;
  }

  if (!user) {
    return <SignInScreen onSignIn={handleSignIn} busy={busy} error={authError} />;
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Roomline home">
          <span className="brand-mark" aria-hidden="true">R</span>
          <span>roomline</span>
        </a>
        <div className="account-controls">
          <span className="account-name">{user.displayName || user.email}</span>
          <button className="button button-quiet" onClick={() => signOut(auth)}>Sign out</button>
        </div>
      </header>

      <div className="workspace">
        <aside
          ref={drawerRef}
          className={`room-sidebar ${drawerOpen ? "drawer-open" : ""}`}
          aria-label={drawerOpen ? "Room menu" : "Chat rooms"}
          role={drawerOpen ? "dialog" : undefined}
          aria-modal={drawerOpen ? "true" : undefined}
        >
          <div className="sidebar-heading">
            <p className="eyebrow">YOUR SPACES</p>
            <span className="room-count">02</span>
          </div>
          <nav className="room-list" aria-label="Choose a room">
            {ROOMS.map((item, index) => (
              <button
                key={item.id}
                className={`room-choice ${room.id === item.id ? "selected" : ""}`}
                onClick={() => chooseRoom(item.id)}
                aria-current={room.id === item.id ? "page" : undefined}
              >
                <span className={`room-icon room-icon-${index}`} aria-hidden="true">
                  {index === 0 ? "✳" : "↗"}
                </span>
                <span className="room-choice-copy">
                  <strong>{item.name}</strong>
                  <small>{item.description}</small>
                </span>
                {room.id === item.id && <span className="selected-dot" aria-hidden="true" />}
              </button>
            ))}
          </nav>
          <div className="sidebar-footer">
            <span className="online-indicator" aria-hidden="true" />
            <span>Connected as {user.displayName?.split(" ")[0] || "member"}</span>
          </div>
        </aside>

        {drawerOpen && (
          <button className="drawer-backdrop" aria-label="Close room menu" onClick={() => {
            setDrawerOpen(false);
            drawerTriggerRef.current?.focus();
          }} />
        )}

        <section className="chat-panel" aria-label={`${room.name} chat`}>
          <header className="room-header">
            <button
              ref={drawerTriggerRef}
              className="icon-button mobile-menu-button"
              aria-label="Open room menu"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <span aria-hidden="true">☰</span>
            </button>
            <div className="room-heading">
              <span className={`room-icon room-icon-${ROOMS.indexOf(room)}`} aria-hidden="true">
                {ROOMS.indexOf(room) === 0 ? "✳" : "↗"}
              </span>
              <div>
                <p className="eyebrow">COMMUNITY ROOM</p>
                <h1>{room.name}</h1>
              </div>
            </div>
            <span className="room-live"><span className="online-indicator" />Live</span>
          </header>

          <div className="conversation">
            <div className="conversation-intro">
              <span className="intro-icon" aria-hidden="true">{ROOMS.indexOf(room) === 0 ? "✳" : "↗"}</span>
              <h2>Welcome to {room.name}</h2>
              <p>{room.description} Messages are shared with everyone in this room.</p>
            </div>
            {messagesError && <p className="error-message inline-error" role="alert">{messagesError}</p>}
            <div className="message-list" aria-live="polite" aria-relevant="additions">
              {messages.map((message) => <Message key={message.id} message={message} />)}
              {messages.length === 0 && !messagesError && (
                <p className="empty-state">No messages yet. Start the conversation.</p>
              )}
            </div>
          </div>

          <form className="composer" onSubmit={handleSubmit}>
            {room.kind === "community" ? (
              <div className="metadata-fields">
                <label>
                  Verification
                  <select value={verificationStatus} onChange={(event) => setVerificationStatus(event.target.value)}>
                    <option value="pending">Pending</option>
                    <option value="verified">Verified</option>
                    <option value="disputed">Disputed</option>
                  </select>
                </label>
                <label className="evidence-field">
                  Evidence URL <span className="optional-label">(optional)</span>
                  <input
                    type="url"
                    value={evidenceUrl}
                    onChange={(event) => setEvidenceUrl(event.target.value)}
                    placeholder="https://…"
                  />
                </label>
              </div>
            ) : (
              <div className="metadata-fields tactical-field">
                <label>
                  Message type
                  <select value={tag} onChange={(event) => setTag(event.target.value)}>
                    <option value="plan">Plan</option>
                    <option value="update">Update</option>
                    <option value="alert">Alert</option>
                  </select>
                </label>
              </div>
            )}
            <label className="visually-hidden" htmlFor="message-text">Write a message</label>
            <div className="compose-row">
              <textarea
                ref={inputRef}
                id="message-text"
                value={text}
                onChange={(event) => setText(event.target.value)}
                maxLength={1000}
                rows={1}
                placeholder="Share something with the room…"
                required
              />
              <span className="character-count" aria-live="polite">{text.length}/1000</span>
              <button className="button button-primary send-button" type="submit" disabled={sending || !text.trim()}>
                {sending ? "Sending…" : "Send"} <span aria-hidden="true">↑</span>
              </button>
            </div>
            {sendError && <p className="error-message" role="alert">{sendError}</p>}
          </form>
        </section>
      </div>
    </main>
  );
}
