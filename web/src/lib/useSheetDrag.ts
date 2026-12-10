import { useEffect, type RefObject } from 'react';

const CLOSE_DISTANCE = 100; // px dragged down to dismiss
const CLOSE_VELOCITY = 0.6; // px/ms flick speed to dismiss
const HEADER_ZONE = 64; // px from the sheet top that always drags

/**
 * Swipe-down-to-dismiss for a bottom sheet. Touch (and mouse) drags that start on the
 * header, or anywhere while the sheet's scroll is at the top, move the sheet with the
 * finger. Release past CLOSE_DISTANCE or with a fast flick calls onClose; otherwise it
 * springs back. Inputs and selects never start a drag.
 */
export function useSheetDrag(ref: RefObject<HTMLElement | null>, open: boolean, onClose: () => void) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !open) return;

    let startY = 0;
    let lastY = 0;
    let lastT = 0;
    let velocity = 0;
    let state: 'idle' | 'pending' | 'drag' | 'scroll' = 'idle';

    const begin = (target: EventTarget | null, y: number) => {
      if ((target as HTMLElement | null)?.closest?.('input, select, textarea')) return;
      const inHeader = y - el.getBoundingClientRect().top <= HEADER_ZONE;
      if (!inHeader && el.scrollTop > 0) return;
      startY = lastY = y;
      lastT = performance.now();
      velocity = 0;
      state = 'pending';
    };
    const move = (y: number, e: Event) => {
      if (state === 'idle' || state === 'scroll') return;
      const dy = y - startY;
      if (state === 'pending') {
        if (Math.abs(dy) < 6) return;
        if (dy < 0 || (el.scrollTop > 0 && y - el.getBoundingClientRect().top > HEADER_ZONE)) {
          state = 'scroll';
          return;
        }
        state = 'drag';
        el.style.transition = 'none';
      }
      if (e.cancelable) e.preventDefault();
      const now = performance.now();
      if (now > lastT) velocity = (y - lastY) / (now - lastT);
      lastY = y;
      lastT = now;
      el.style.transform = `translateY(${Math.max(0, dy)}px)`;
    };
    const end = (y: number) => {
      const was = state;
      state = 'idle';
      const dy = y - startY;
      if (was === 'pending' && dy > CLOSE_DISTANCE) return onClose(); // jumped without intermediate moves
      if (was !== 'drag') return;
      el.style.transition = '';
      el.style.transform = '';
      if (dy > CLOSE_DISTANCE || (dy > 20 && velocity > CLOSE_VELOCITY)) onClose();
    };

    const ts = (e: TouchEvent) => begin(e.target, e.touches[0].clientY);
    const tm = (e: TouchEvent) => move(e.touches[0].clientY, e);
    const te = (e: TouchEvent) => end(e.changedTouches[0].clientY);
    const tc = () => {
      if (state === 'drag') {
        el.style.transition = '';
        el.style.transform = '';
      }
      state = 'idle';
    };
    const md = (e: MouseEvent) => {
      if (e.button !== 0) return;
      begin(e.target, e.clientY);
      if (state === 'pending') {
        window.addEventListener('mousemove', mm);
        window.addEventListener('mouseup', mu);
      }
    };
    const mm = (e: MouseEvent) => move(e.clientY, e);
    const mu = (e: MouseEvent) => {
      window.removeEventListener('mousemove', mm);
      window.removeEventListener('mouseup', mu);
      end(e.clientY);
    };

    el.addEventListener('touchstart', ts, { passive: true });
    el.addEventListener('touchmove', tm, { passive: false });
    el.addEventListener('touchend', te);
    el.addEventListener('touchcancel', tc);
    el.addEventListener('mousedown', md);
    return () => {
      el.removeEventListener('touchstart', ts);
      el.removeEventListener('touchmove', tm);
      el.removeEventListener('touchend', te);
      el.removeEventListener('touchcancel', tc);
      el.removeEventListener('mousedown', md);
      window.removeEventListener('mousemove', mm);
      window.removeEventListener('mouseup', mu);
      el.style.transition = '';
      el.style.transform = '';
    };
  }, [ref, open, onClose]);
}
