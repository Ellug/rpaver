"use client";

import { useEffect, useRef, useState } from "react";
import { fetchImagesFromStorage } from "@/utils/Storage";
import { useImageNavigator } from "@/utils/useImageNavigator";
import ImageModal from "./ImageModal";
import LazyImage from "./LazyImage";

interface GalleryAlbumProps {
  path: string;
  expanded?: boolean;
  deferUntilVisible?: boolean;
  showNames?: boolean;
}

export default function GalleryAlbum({ path, expanded = true, deferUntilVisible = false, showNames = false }: GalleryAlbumProps) {
  const container = useRef<HTMLDivElement>(null);
  const request = useRef<Promise<string[]> | null>(null);
  const [images, setImages] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { selectedItem, open, close, next, prev } = useImageNavigator([images ?? []]);

  useEffect(() => {
    if (!expanded || images !== null) return;
    let active = true;

    const load = () => {
      request.current ??= fetchImagesFromStorage(path);
      request.current.then(urls => {
        if (active) setImages(urls);
      }).catch(() => {
        request.current = null;
        if (active) setFailed(true);
      });
    };

    let observer: IntersectionObserver | undefined;
    if (deferUntilVisible && container.current && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        observer?.disconnect();
        load();
      }, { rootMargin: "600px 0px" });
      observer.observe(container.current);
    } else {
      load();
    }
    return () => {
      active = false;
      observer?.disconnect();
    };
  }, [path, expanded, deferUntilVisible, images, attempt]);

  if (!expanded) return null;

  return (
    <div ref={container}>
      {failed && images === null ? (
        <button type="button" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>
          이미지 목록을 불러오지 못했습니다. 다시 시도
        </button>
      ) : images === null ? (
        <p className={deferUntilVisible ? "min-h-48 text-gray-400" : "text-gray-400"}>이미지 목록을 불러오는 중…</p>
      ) : images.length === 0 ? (
        <p className="text-gray-400">이미지 없음</p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {images.map((url, index) => (
            <div key={url}>
              <LazyImage src={url} alt={`이미지 ${index + 1}`} onClick={() => open(0, index)} />
              {showNames && <p className="text-sm text-gray-600 mt-1 text-center">image_{index}</p>}
            </div>
          ))}
        </div>
      )}
      {selectedItem && <ImageModal imageUrl={selectedItem} onClose={close} onNext={next} onPrev={prev} />}
    </div>
  );
}
