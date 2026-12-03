import { useState } from "react";

type LazyImageProps = {
  src: string;
  alt: string;
  onClick: () => void;
};

export default function LazyImage({ src, alt, onClick }: LazyImageProps) {
  const [settledSrc, setSettledSrc] = useState<string | null>(null);
  return (
    <button type="button" onClick={onClick} className="content block w-full cursor-pointer">
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setSettledSrc(src)}
        onError={() => setSettledSrc(src)}
        className={`block w-full rounded-md transition-transform duration-200 hover:scale-[1.02] ${settledSrc === src ? "" : "aspect-[3/4] object-contain bg-gray-800 animate-pulse"}`}
      />
    </button>
  );
}
