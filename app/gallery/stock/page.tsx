"use client";

import React, { useState } from "react";
import { storage } from "@/libs/firebaseConfig";
import { ref, uploadBytes } from "firebase/storage";
import GalleryAlbum from "@/components/GalleryAlbum";
import LoadingModal from "@/components/LoadingModal";
import { useGalleryFolders } from "@/utils/useGalleryFolders";

export default function GalleryStock() {
  const { folders, setFolders, loading, failed, retry } = useGalleryFolders("imgStock");
  const [uploading, setUploading] = useState(false);
  const [revisions, setRevisions] = useState<Map<string, number>>(new Map());
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [selectedFolder, setSelectedFolder] = useState<string>("");
  const [newFolder, setNewFolder] = useState<string>("");

  // 폴더별 토글 기능
  const handleToggle = (folder: string) => {
    setExpandedFolders(previous => {
      const next = new Set(previous);
      if (next.has(folder)) next.delete(folder);
      else next.add(folder);
      return next;
    });
  };

  // 이미지 업로드 핸들러
  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files || !selectedFolder) {
      alert("📂 업로드할 폴더를 선택해주세요.");
      return;
    }
    const files = Array.from(event.target.files);

    const input = event.target;
    setUploading(true);
    try {
      const results = await Promise.allSettled(files.map(file =>
        uploadBytes(ref(storage, `imgStock/${selectedFolder}/${file.name}`), file)
      ));
      const failures = results.filter(result => result.status === "rejected").length;
      if (failures < files.length) {
        setRevisions(previous => new Map(previous).set(selectedFolder, (previous.get(selectedFolder) ?? 0) + 1));
      }
      alert(failures ? `${files.length}개 중 ${failures}개 업로드에 실패했습니다.` : "업로드가 완료됐습니다.");
    } finally {
      input.value = "";
      setUploading(false);
    }
  };

  // 새 폴더 추가 핸들러
  const handleAddFolder = () => {
    if (!newFolder.trim()) return;
    if (folders.includes(newFolder)) {
      alert("⚠️ 이미 존재하는 폴더입니다.");
      return;
    }

    setFolders(previous => [...previous, newFolder]);
    setSelectedFolder(newFolder);
    setNewFolder("");
  };

  return (
    <div className="p-6 bg-gray-900 text-white rounded-lg shadow-lg max-w-7xl mx-auto">
      {(loading || uploading) && <LoadingModal />}
      {failed && <button onClick={retry}>폴더 목록을 불러오지 못했습니다. 다시 시도</button>}

      <h1 className="text-2xl font-bold mb-4">갤러리 저장소</h1>
      <div className="flex justify-between items-center mb-6">

        {/* 폴더 선택 및 업로드 */}
        <div className="ml-auto flex flex-col md:flex-row gap-4 items-center space-x-4">

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="새 폴더 이름"
              value={newFolder}
              onChange={(e) => setNewFolder(e.target.value)}
              className="bg-gray-800 text-white px-3 py-2 rounded-md"
            />
            <button onClick={handleAddFolder} className="bg-green-600 px-3 py-2 rounded-md hover:bg-green-500">
              + 추가
            </button>
          </div>

          {/* 폴더 선택 업로드 */}
          <div className="flex gap-2">
            <select
              value={selectedFolder}
              onChange={(e) => setSelectedFolder(e.target.value)}
              className="bg-gray-800 text-white px-3 py-2 rounded-md"
            >
              <option value="">📂 폴더 선택</option>
              {folders.map(folder => (
                <option key={folder} value={folder}>
                  {folder}
                </option>
              ))}
            </select>
            <label className="bg-blue-600 text-white px-4 py-2 rounded-md cursor-pointer hover:bg-blue-500 transition">
              업로드
              <input type="file" multiple accept="image/*" onChange={handleUpload} className="hidden" />
            </label>
          </div>
        </div>
      </div>

      {/* 저장소 리스트 */}
      <div className="space-y-6">
        {folders.map(folder => (
          <div key={folder} className="border border-gray-700 p-4 rounded-lg">
            {/* 폴더 클릭 시 이미지 리스트 토글 */}
            <h2
              className={`text-2xl font-semibold mb-2 cursor-pointer hover:text-yellow-400 ${
                expandedFolders.has(folder) ? "text-yellow-500" : "text-gray-300"
              }`}
              onClick={() => handleToggle(folder)}
            >
              📂 {folder} {expandedFolders.has(folder) ? "닫기" : "열기"}
            </h2>

            <GalleryAlbum key={revisions.get(folder) ?? 0} path={`imgStock/${folder}`} expanded={expandedFolders.has(folder)} />
          </div>
        ))}
      </div>

    </div>
  );
}
