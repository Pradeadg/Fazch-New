import { useEffect, useRef } from 'react';

// Keep the gallery button as the only hit target. Sample its decoded image.
export function PhotoLens() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const lens = ref.current!;
    const button = lens.parentElement!;
    const fine = matchMedia('(any-hover: hover) and (any-pointer: fine)');
    const events = new AbortController();
    const options = { signal: events.signal };
    let frame = 0;
    let dismissed = false;

    function hide() {
      cancelAnimationFrame(frame);
      frame = 0;
      lens.hidden = true;
    }

    function track(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || !fine.matches || dismissed) return hide();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const photo = button.querySelector('img');
        if (!photo?.complete || !photo.naturalWidth) return hide();
        const { left, top, width, height } = photo.getBoundingClientRect();
        const x = event.clientX - left;
        const y = event.clientY - top;
        if (!width || !height || x < 0 || y < 0 || x > width || y > height) return hide();

        const size = Math.min(220, width * .44, height);
        const dx = Math.min(width - size, Math.max(0, x - size / 2));
        const dy = Math.min(height - size, Math.max(0, y - size / 2));
        const pixels = Math.round(size * devicePixelRatio);
        if (lens.width !== pixels) lens.width = lens.height = pixels;
        const ctx = lens.getContext('2d');
        if (!ctx) return hide();

        // Cover, centered horizontally and top-aligned. At 2x, the source
        // begins halfway between the clamped lens origin and the pointer.
        const fit = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
        const crop = (photo.naturalWidth * fit - width) / 2;
        const span = size / (2 * fit);
        ctx.clearRect(0, 0, pixels, pixels);
        ctx.drawImage(photo, (crop + (dx + x) / 2) / fit, (dy + y) / (2 * fit),
          span, span, 0, 0, pixels, pixels);
        lens.style.width = size + 'px';
        lens.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
        lens.hidden = false;
      });
    }

    button.addEventListener('pointerenter', track, options);
    button.addEventListener('pointermove', track, options);
    button.addEventListener('pointerleave', () => { dismissed = false; hide(); }, options);
    button.addEventListener('pointercancel', hide, options);
    button.addEventListener('pointerdown', hide, options);
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape' && (!lens.hidden || frame)) dismissed = true;
      hide();
    }, options);
    window.addEventListener('scroll', hide, { ...options, capture: true });
    window.addEventListener('resize', hide, options);
    window.addEventListener('blur', hide, options);
    fine.addEventListener('change', hide, options);
    return () => { events.abort(); hide(); };
  }, []);

  return <canvas ref={ref} hidden aria-hidden="true"
    className="pointer-events-none absolute left-0 top-0 rounded-full bg-[#EAEAEA] shadow-xl outline-2 -outline-offset-2 outline-white/90" />;
}
