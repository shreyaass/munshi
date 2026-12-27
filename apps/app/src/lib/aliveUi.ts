import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'em.alive_ui';
const listeners = new Set<(enabled: boolean) => void>();

function readStoredAliveUi(): boolean {
  if (typeof window === 'undefined') return true;
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw === null ? true : raw === 'true';
}

let currentAliveUi = readStoredAliveUi();

export function applyAliveUiAttribute(enabled: boolean) {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-alive-ui', enabled ? 'on' : 'off');
}

export function isAliveUiEnabled(): boolean {
  return currentAliveUi;
}

export function setAliveUiEnabled(next: boolean) {
  currentAliveUi = next;
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, String(next));
  }
  applyAliveUiAttribute(next);
  listeners.forEach((fn) => fn(next));
}

export function useAliveUi(): [boolean, (next: boolean) => void] {
  const [enabled, setEnabled] = useState<boolean>(currentAliveUi);

  useEffect(() => {
    applyAliveUiAttribute(currentAliveUi);
    const onChange = (val: boolean) => setEnabled(val);
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  const update = useCallback((next: boolean) => {
    setAliveUiEnabled(next);
  }, []);

  return [enabled, update];
}

/** Track last pointer coordinates so GPU theme bloom originates at the tapped button. */
let lastPointer = { x: 0, y: 0, hasPoint: false };

export function installAliveInteractions() {
  if (typeof window === 'undefined' || (window as unknown as { __munshiAliveInit?: boolean }).__munshiAliveInit) {
    return;
  }
  (window as unknown as { __munshiAliveInit?: boolean }).__munshiAliveInit = true;
  applyAliveUiAttribute(currentAliveUi);

  window.addEventListener(
    'pointerdown',
    (e: PointerEvent) => {
      lastPointer = { x: e.clientX, y: e.clientY, hasPoint: true };
      if (!currentAliveUi) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(
        '[data-ripple="true"], button.glass-control, a.glass-control, .tactile-card',
      );
      if (!target) return;

      const rect = target.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const size = Math.max(rect.width, rect.height) * 0.9;
      const ripple = document.createElement('span');
      ripple.className = 'tap-ripple';
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX ? e.clientX - rect.left : rect.width / 2}px`;
      ripple.style.top = `${e.clientY ? e.clientY - rect.top : rect.height / 2}px`;
      target.appendChild(ripple);
      window.setTimeout(() => ripple.remove(), 650);
    },
    { passive: true },
  );
}

export function getLastPointerOrigin(): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 0, y: 0 };
  if (lastPointer.hasPoint) return { x: lastPointer.x, y: lastPointer.y };
  return { x: window.innerWidth - 40, y: 36 };
}
