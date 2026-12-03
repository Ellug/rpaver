"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

type Props = { images: string[]; name: string; loadingMore?: boolean };
type Frame = { current: number | null; previous: number | null };

export default function CharacterAlbum({ images, name, loadingMore = false }: Props) {
  const [index, setIndex] = useState(0);
  const [frame, setFrame] = useState<Frame>({ current: null, previous: null });
  const [failed, setFailed] = useState<number | null>(null);
  const [retries, setRetries] = useState<Record<number, number>>({});
  const [expanded, setExpanded] = useState(false);
  const requestedPhoto = useRef<HTMLImageElement>(null);
  const photoButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const count = images.length;
  const requestedUrl = images[index];
  const retry = retries[index] ?? 0;

  // Decode the actual slide element before fading it over the current photo.
  useEffect(() => {
    const photo = requestedPhoto.current;
    if (!photo) return;
    let active = true;
    function reveal() {
      if (!active) return;
      setFailed(null);
      setFrame(last => last.current === index ? last : { current: index, previous: last.current });
    }
    function fail() {
      if (active) setFailed(index);
    }
    if (typeof photo.decode === "function") {
      photo.decode().then(reveal, () => photo.complete && photo.naturalWidth ? reveal() : fail());
    } else if (photo.complete) {
      if (photo.naturalWidth) reveal();
      else fail();
    } else {
      photo.addEventListener("load", reveal);
      photo.addEventListener("error", fail);
    }
    return () => {
      active = false;
      photo.removeEventListener("load", reveal);
      photo.removeEventListener("error", fail);
    };
  }, [index, requestedUrl, retry]);

  useEffect(() => {
    if (!expanded) return;
    const overflow = document.body.style.overflow;
    const opener = photoButton.current;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus({ preventScroll: true });
    };
  }, [expanded]);

  function adjacentIndex(current: number, step: number) {
    if (loadingMore) return Math.max(0, Math.min(count - 1, current + step));
    return (current + step + count) % count;
  }

  function move(step: number) {
    if (count > 1) setIndex(current => adjacentIndex(current, step));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    } else if (expanded && event.key === "Escape") {
      event.preventDefault();
      setExpanded(false);
    } else if (expanded && event.key === "Tab") {
      const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  function startSwipe(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    swiped.current = false;
    drag.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function endSwipe(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || !drag.current) return;
    const dx = event.clientX - drag.current.x;
    const dy = event.clientY - drag.current.y;
    drag.current = null;
    if (count > 1 && Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
      swiped.current = true;
      move(dx < 0 ? 1 : -1);
    }
  }

  if (!count) return null;
  const slots = new Set([index]);
  if (frame.current !== null) {
    slots.add(frame.current);
    slots.add(adjacentIndex(index, -1));
    slots.add(adjacentIndex(index, 1));
  }
  if (frame.previous !== null) slots.add(frame.previous);
  const control = "absolute z-20 grid h-10 w-10 place-items-center rounded-full bg-black/65 text-white hover:bg-black/90 focus-visible:outline focus-visible:outline-white";

  return (
    <section className="mx-auto w-full max-w-5xl">
      <div className="relative aspect-[4/5] max-h-[min(72svh,712px)] sm:aspect-[4/3]">
        <div
          role={expanded ? "dialog" : "region"} aria-modal={expanded || undefined}
          aria-label={`${name} 사진 앨범`} onKeyDown={onKeyDown}
          className={expanded ? "fixed inset-0 z-50 bg-black" : "absolute inset-0 overflow-hidden rounded-lg bg-gray-950"}
        >
          <button
            ref={photoButton} type="button" aria-label={expanded ? "사진 축소" : "사진 확대"}
            className={`absolute inset-0 h-full w-full select-none touch-pan-y focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-white ${expanded ? "cursor-zoom-out" : "cursor-zoom-in"}`}
            onPointerDown={startSwipe} onPointerUp={endSwipe}
            onPointerCancel={() => { drag.current = null; }}
            onClick={event => {
              if (!swiped.current || event.detail === 0) setExpanded(value => !value);
              swiped.current = false;
            }}
          >
            {[...slots].sort((a, b) => a - b).map(slot => (
              <img
                key={`${slot}-${retries[slot] ?? 0}`} ref={slot === index ? requestedPhoto : undefined}
                src={images[slot]} alt={slot === frame.current ? `${name} 사진 ${slot + 1}` : ""}
                draggable={false} fetchPriority={slot === index ? "high" : "low"}
                className={`pointer-events-none absolute inset-0 h-full w-full bg-gray-950 object-contain transition-opacity motion-reduce:transition-none ${
                  slot === frame.current ? `z-10 opacity-100 ${frame.previous === null ? "duration-0" : "duration-200"}` :
                  slot === frame.previous ? "opacity-0 delay-200 duration-0" : "opacity-0"
                }`}
              />
            ))}
          </button>
          {expanded && <button ref={closeButton} type="button" aria-label="앨범 닫기"
            className={`${control} right-3 top-3`} onClick={() => setExpanded(false)}><X /></button>}
          {count > 1 && <>
            <button type="button" aria-label="이전 사진" aria-disabled={loadingMore && index === 0}
              onClick={() => move(-1)} className={`${control} left-2 top-1/2 -translate-y-1/2 aria-disabled:opacity-40`}><ChevronLeft /></button>
            <button type="button" aria-label="다음 사진" aria-disabled={loadingMore && index === count - 1}
              onClick={() => move(1)} className={`${control} right-2 top-1/2 -translate-y-1/2 aria-disabled:opacity-40`}><ChevronRight /></button>
          </>}
          <span aria-live="polite" className="pointer-events-none absolute bottom-3 right-3 z-20 rounded-full bg-black/65 px-3 py-1 text-xs tabular-nums text-white">
            {loadingMore ? `${(frame.current ?? index) + 1}번째 사진` : `${(frame.current ?? index) + 1} / ${count}`}
          </span>
          {failed === index ? (
            <button type="button" className="absolute bottom-3 left-3 z-20 rounded bg-black/80 px-3 py-1 text-sm text-white"
              onClick={() => { setFailed(null); setRetries(last => ({ ...last, [index]: retry + 1 })); }}>
              사진 불러오기 실패 · 다시 시도
            </button>
          ) : frame.current !== index && (
            <span role="status" className="pointer-events-none absolute bottom-3 left-3 z-20 rounded bg-black/65 px-3 py-1 text-xs text-white">사진을 불러오는 중…</span>
          )}
        </div>
      </div>
      {!expanded && count > 1 && (
        <div aria-label="사진 선택" className="mt-2 hidden flex-wrap justify-center sm:flex">
          {images.map((url, slot) => (
            <button key={url} type="button" aria-label={`${slot + 1}번째 사진`} aria-current={slot === index ? "true" : undefined}
              onClick={() => setIndex(slot)} className="grid h-6 w-5 place-items-center">
              <span className={`h-2 w-2 rounded-full ${slot === index ? "bg-yellow-400" : "bg-gray-500"}`} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
