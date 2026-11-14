import { useEffect, useRef, useState } from 'react';
import { Button, Modal } from '../../../shared/ui-kit';
import { useAuth } from './auth-context';

const WARNING_SECONDS = 60;
const THROTTLE_MS = 5000;

/**
 * Inactivity timer (US-AUT-005, G-30): warns 60 s before the server-side idle timeout and signs out at 0.
 * The server remains authoritative; this only improves the experience.
 */
export function SessionTimer() {
  const { user, Logout, Refresh } = useAuth();
  const idleSeconds = user?.idleTimeoutSeconds ?? 900;
  const lastActivity = useRef(Date.now());
  const lastRefresh = useRef(Date.now());
  const [secondsLeft, setSecondsLeft] = useState(idleSeconds);

  useEffect(() => {
    const Mark = (): void => {
      const now = Date.now();
      if (now - lastActivity.current < THROTTLE_MS) return;
      lastActivity.current = now;
      // Keep the server session alive at most once per minute while the user is active.
      if (now - lastRefresh.current > 60_000) {
        lastRefresh.current = now;
        void Refresh();
      }
    };
    const events: Array<keyof WindowEventMap> = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'];
    events.forEach((name) => window.addEventListener(name, Mark, { passive: true }));
    const timer = window.setInterval(() => {
      const left = idleSeconds - Math.floor((Date.now() - lastActivity.current) / 1000);
      setSecondsLeft(left);
      if (left <= 0) void Logout('You were signed out after a period of inactivity.');
    }, 1000);
    return () => {
      events.forEach((name) => window.removeEventListener(name, Mark));
      window.clearInterval(timer);
    };
  }, [idleSeconds, Logout, Refresh]);

  if (secondsLeft > WARNING_SECONDS || secondsLeft <= 0) return null;

  const StaySignedIn = (): void => {
    lastActivity.current = Date.now();
    lastRefresh.current = Date.now();
    setSecondsLeft(idleSeconds);
    void Refresh();
  };

  return (
    <Modal
      title="Still there?"
      onClose={StaySignedIn}
      actions={
        <>
          <Button variant="secondary" onClick={() => void Logout()}>
            Sign out
          </Button>
          <Button onClick={StaySignedIn}>Stay signed in</Button>
        </>
      }
    >
      <p>For your security you will be signed out in {secondsLeft} seconds.</p>
    </Modal>
  );
}
