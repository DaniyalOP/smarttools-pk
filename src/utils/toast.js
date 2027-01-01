/**
 * Lightweight, dependency-free toast notification utility for SmartTools PK developer tools.
 * Works on mobile and desktop using safe textContent rendering and auto-dismisses after 2s.
 */

let activeToast = null;
let dismissTimer = null;

/**
 * Show a temporary floating toast notification at the bottom-center of the viewport.
 * @param {string} message - Plain text message (e.g., "✅ Copied!", "🔄 Converting...", "💾 Downloaded!")
 * @param {number} [duration=2000] - Auto-dismiss delay in milliseconds
 */
export function showToast(message, duration = 2000) {
  if (typeof document === 'undefined' || !message) return;

  if (dismissTimer) {
    window.clearTimeout(dismissTimer);
    dismissTimer = null;
  }

  if (activeToast && activeToast.parentNode) {
    activeToast.parentNode.removeChild(activeToast);
    activeToast = null;
  }

  const isDark = document.documentElement.classList.contains('dark');
  const el = document.createElement('div');
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.textContent = message;

  Object.assign(el.style, {
    position: 'fixed',
    bottom: '24px',
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: '9999',
    maxWidth: 'calc(100vw - 32px)',
    padding: '10px 18px',
    borderRadius: 'var(--border-radius, 0.75rem)',
    border: isDark ? '1px solid rgba(16, 185, 129, 0.45)' : '1px solid rgba(5, 150, 105, 0.35)',
    background: isDark ? '#11161D' : '#0F172A',
    color: '#F3F6F9',
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    fontSize: '14px',
    fontWeight: '600',
    lineHeight: '1.3',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    textAlign: 'center',
    boxShadow: '0 12px 28px -8px rgba(0, 0, 0, 0.45)',
    pointerEvents: 'none',
    opacity: '0',
    transition: 'opacity 160ms ease',
  });

  document.body.appendChild(el);
  activeToast = el;

  window.requestAnimationFrame(() => {
    if (activeToast === el) el.style.opacity = '1';
  });

  dismissTimer = window.setTimeout(() => {
    el.style.opacity = '0';
    window.setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
      if (activeToast === el) activeToast = null;
    }, 180);
    dismissTimer = null;
  }, duration);
}
