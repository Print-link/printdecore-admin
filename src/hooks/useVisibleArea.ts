import { useEffect, useState, type CSSProperties } from 'react';

/**
 * The part of the screen the on-screen keyboard leaves free. iPhones slide the
 * keyboard over the page without resizing it, which would hide a dialog's
 * fields and buttons, so dialogs are sized to this instead.
 */
export const useVisibleArea = (active: boolean): CSSProperties | undefined => {
  const [area, setArea] = useState<CSSProperties>();
  useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) return;
    const update = () => {
      // Only when the keyboard is up, and not when the page is just pinch-zoomed.
      // Compared with the page's height: Safari shrinks window.innerHeight with the keyboard.
      const keyboard = vv.scale === 1 && document.documentElement.clientHeight - vv.height > 80;
      setArea(keyboard ? { top: vv.offsetTop, height: vv.height, bottom: 'auto' } : undefined);
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, [active]);

  // The dialog just got shorter: keep the field being typed in on screen
  const height = area?.height;
  useEffect(() => {
    if (height && document.activeElement?.matches('input, textarea')) document.activeElement.scrollIntoView({ block: 'center' });
  }, [height]);
  return area;
};
