"use client";

import GalleryAlbum from "@/components/GalleryAlbum";
import LoadingModal from "@/components/LoadingModal";
import { useGalleryFolders } from "@/utils/useGalleryFolders";

export default function GalleryResults({ queryText }: { queryText: string }) {
  const { folders, loading, failed, retry } = useGalleryFolders("charactersIMG");
  const matchingFolders = folders.filter(folder => folder.includes(queryText));

  if (loading) return <LoadingModal />;
  if (failed) return <button onClick={retry}>폴더 목록을 불러오지 못했습니다. 다시 시도</button>;
  if (!queryText || !matchingFolders.length) return <p className="text-center text-gray-500">검색 결과가 없습니다.</p>;

  return (
    <div>
      {matchingFolders.map(folder => (
        <div key={folder} className="border border-gray-300 p-4 rounded-lg shadow-md">
          <h3 className="text-lg font-semibold mb-3">📂 {folder}</h3>
          <GalleryAlbum path={`charactersIMG/${folder}`} deferUntilVisible showNames />
        </div>
      ))}
    </div>
  );
}
