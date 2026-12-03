"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useCharacters } from "@/utils/useCharacters";
import { useGalleryFolders } from "@/utils/useGalleryFolders";
import { downloadAlbum } from "@/utils/downloadZip";
import GalleryAlbum from "./GalleryAlbum";
import LoadingModal from "./LoadingModal";

export default function CharacterGallery({ library = false }: { library?: boolean }) {
  const router = useRouter();
  const { idsByName } = useCharacters();
  const { folders, loading, failed, retry } = useGalleryFolders("charactersIMG");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [downloading, setDownloading] = useState<Set<string>>(new Set());
  const [showList, setShowList] = useState(false);
  const sections = useRef(new Map<string, HTMLDivElement>());

  function openCharacter(folder: string) {
    const id = idsByName.get(folder);
    if (id) router.push(`/board/character/detail/${encodeURIComponent(id)}`);
    else alert("⚠️ 해당 캐릭터의 ID를 찾을 수 없습니다.");
  }

  function toggle(folder: string) {
    setExpanded(previous => {
      const next = new Set(previous);
      if (next.has(folder)) next.delete(folder);
      else next.add(folder);
      return next;
    });
  }

  async function download(folder: string) {
    setDownloading(previous => new Set(previous).add(folder));
    try {
      await downloadAlbum(folder);
    } catch {
      alert("앨범 다운로드에 실패했습니다.");
    } finally {
      setDownloading(previous => {
        const next = new Set(previous);
        next.delete(folder);
        return next;
      });
    }
  }

  return (
    <div className="p-6 bg-gray-900 text-white rounded-lg shadow-lg max-w-7xl mx-auto relative">
      {loading && <LoadingModal />}
      <h1 className="text-2xl font-bold mb-4">캐릭터 갤러리</h1>
      {failed && <button onClick={retry}>폴더 목록을 불러오지 못했습니다. 다시 시도</button>}
      <div className="space-y-6">
        {folders.map(folder => (
          <div
            key={folder}
            ref={element => {
              if (element) sections.current.set(folder, element);
              else sections.current.delete(folder);
            }}
            className="border border-gray-700 p-4 rounded-lg"
          >
            <div className="flex justify-between items-center mb-2">
              <h2 className="text-2xl font-semibold hover:text-gold text-gray-300">
                <button onClick={() => openCharacter(folder)}>{folder}</button>
              </h2>
              {library && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => download(folder)}
                    className="text-sm bg-gray-700 px-2 py-1 rounded hover:bg-gray-600 disabled:opacity-50"
                    disabled={downloading.has(folder)}
                  >
                    {downloading.has(folder) ? "다운로드 중..." : "앨범 다운로드"}
                  </button>
                  <button
                    onClick={() => toggle(folder)}
                    aria-expanded={expanded.has(folder)}
                    className="text-sm bg-gray-700 px-2 py-1 rounded hover:bg-gray-600"
                  >
                    {expanded.has(folder) ? "이미지 닫기" : "이미지 보기"}
                  </button>
                </div>
              )}
            </div>
            <GalleryAlbum path={`charactersIMG/${folder}`} expanded={!library || expanded.has(folder)} deferUntilVisible={!library} />
          </div>
        ))}
      </div>

      <div className="fixed bottom-0 md:bottom-4 right-0 md:right-4 flex flex-col items-end">
        {showList && (
          <div className="bg-gray-800 text-white p-4 rounded-lg shadow-lg max-h-[400px] md:max-h-[600px] overflow-y-auto">
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-lg font-bold">캐릭터 목록</h3>
              <div className="flex space-x-2">
                <button aria-label="맨 위로" className="p-1 bg-gray-700 rounded-md" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><ArrowUp size={18} /></button>
                <button aria-label="맨 아래로" className="p-1 bg-gray-700 rounded-md" onClick={() => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" })}><ArrowDown size={18} /></button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {folders.map(folder => (
                <button
                  key={folder}
                  className="bg-gray-700 text-white px-3 py-2 rounded-md text-sm hover:bg-gray-600"
                  onClick={() => {
                    sections.current.get(folder)?.scrollIntoView({ behavior: "smooth", block: "start" });
                    setShowList(false);
                  }}
                >{folder}</button>
              ))}
            </div>
          </div>
        )}
        <button
          aria-label="캐릭터 목록"
          aria-expanded={showList}
          className={`bg-gradient-to-r from-blue-500 to-purple-600 text-white w-12 h-12 rounded-full shadow-lg transition-transform hover:scale-110 ${showList ? "rotate-90" : ""}`}
          onClick={() => setShowList(!showList)}
        >
          <span className="text-xl">{showList ? "✖" : "🔍"}</span>
        </button>
      </div>
    </div>
  );
}
