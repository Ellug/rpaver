"use client";

import React, { useEffect, useState } from "react";
import LoadingModal from "./LoadingModal";
import { formatCharacterName } from "@/utils/NameFilter";
import { fetchImagesFromStorage } from "@/utils/Storage";
import { getDownloadURL, ref } from "firebase/storage";
import { storage } from "@/libs/firebaseConfig";
import { useGalleryFolders } from "@/utils/useGalleryFolders";
import { postAuthenticatedJson } from "@/utils/authenticatedApi";

type ImageLoaderProps = {
  character: {
    name?: string;
    family?: string;
  };
  onClose: () => void;
  setImages: React.Dispatch<React.SetStateAction<string[]>>;
};

export default function ImageLoader({ character, onClose, setImages }: ImageLoaderProps) {
  const { folders, loading: loadingFolders, failed, retry } = useGalleryFolders("imgStock");
  const [selectedFolder, setSelectedFolder] = useState<string>("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchingImages, setFetchingImages] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // 모달이 열릴 때 배경 스크롤 막기
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setImageUrls([]);
    setImageError(false);
    setFetchingImages(!!selectedFolder);
    if (selectedFolder) {
      fetchImagesFromStorage(`imgStock/${selectedFolder}`)
        .then(urls => { if (active) setImageUrls(urls); })
        .catch(() => { if (active) setImageError(true); })
        .finally(() => { if (active) setFetchingImages(false); });
    }
    return () => { active = false; };
  }, [selectedFolder, attempt]);

  // 이미지 선택/해제 토글
  const toggleImageSelection = (imageUrl: string) => {
    setSelectedImages((prevSelected) =>
      prevSelected.includes(imageUrl)
        ? prevSelected.filter((img) => img !== imageUrl) // 선택 해제
        : [...prevSelected, imageUrl] // 선택
    );
  };

  // 불러오기 버튼 클릭 시 이미지 이동 요청
  const handleMoveImages = async () => {
    if (selectedImages.length === 0) {
      alert("📌 복사할 이미지를 선택해주세요.");
      return;
    }
  
    if (!character.name) {
      alert("캐릭터 이름이 없으면 불러올 수 없습니다.");
      return;
    }
  
    setLoading(true);
    try {
      const formattedName = formatCharacterName(character.name, character.family);
  
      const oldPaths = selectedImages.map((url) => {
        const source = ref(storage, url);
        return {
          oldPath: source.fullPath,
          newPath: `charactersIMG/${formattedName}/${source.name}`,
        };
      });
  
      const response = await postAuthenticatedJson("/api/copyFile", { files: oldPaths });
  
      const result = await response.json();
      if (response.ok && result.success) {
  
        // 업데이트된 스토리지 이미지로 갱신
        const newUrls = await Promise.all(
          oldPaths.map(async (file) => {
            const fileRef = ref(storage, file.newPath);
            return await getDownloadURL(fileRef);
          })
        );
  
        setImages((pre) => Array.from(new Set([...pre, ...newUrls])));
        alert("✅ 이미지가 정상적으로 복사되었습니다.");
  
        onClose();
      } else {
        alert(`⚠️ 복사 실패: ${result.error}`);
      }
    } catch (error) {
      console.error("🔥 이미지 복사 오류:", error);
      alert("❌ 이미지 복사 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };
  

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex justify-center items-center">
      {(loading || loadingFolders) && <LoadingModal />}

      <div className="bg-gray-800 p-6 rounded-lg text-white shadow-lg w-full h-full flex flex-col">
        <h2 className="text-xl font-semibold mb-4">폴더 선택 후 이미지를 불러오세요</h2>
        {failed && <button type="button" onClick={retry}>폴더 목록을 불러오지 못했습니다. 다시 시도</button>}

        {/* 폴더 선택 Dropdown */}
        <div className="my-8 flex justify-center">
          <label className="block mr-2">📂 폴더 선택</label>
          <select
            value={selectedFolder}
            onChange={(e) => setSelectedFolder(e.target.value)}
            className="bg-gray-800 text-white px-3 rounded-md w-64"
          >
            <option value="">폴더를 선택하세요</option>
            {folders.map((folder) => (
              <option key={folder} value={folder}>
                {folder}
              </option>
            ))}
          </select>
        </div>

        {/* 이미지 목록을 스크롤 가능하도록 max-height & overflow 설정 */}
        <div className="flex-1 overflow-y-auto border border-gray-700 rounded-md p-2">
          {fetchingImages ? (
            <LoadingModal />
          ) : imageError ? (
            <button type="button" onClick={() => setAttempt(n => n + 1)}>이미지 목록을 불러오지 못했습니다. 다시 시도</button>
          ) : imageUrls.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {imageUrls.map((url, index) => (
                <div
                  key={url}
                  className={`relative border-4 rounded-md cursor-pointer ${
                    selectedImages.includes(url) ? "border-blue-500" : "border-gray-700"
                  }`}
                  onClick={() => toggleImageSelection(url)}
                >
                  <img src={url} alt={`Image ${index}`} loading="lazy" decoding="async" className="w-full object-contain rounded-md" />
                  {selectedImages.includes(url) && (
                    <div className="absolute top-0 right-0 bg-blue-600 text-white px-2 py-1 text-sm rounded-bl-md">
                      ✔ 선택됨
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-300 text-center">📂 폴더를 선택하여 이미지를 불러오세요.</p>
          )}
        </div>

        {/* 버튼 그룹 */}
        <div className="flex justify-end gap-4 mt-6 mr-6">
          <button
            type="button"
            onClick={handleMoveImages}
            className="px-4 py-2 bg-blue-600 rounded-md hover:bg-blue-500 transition"
            disabled={loading || selectedImages.length === 0}
          >
            {loading ? "복사 중..." : "불러오기"}
          </button>
          <button type="button" onClick={onClose} className="px-4 py-2 bg-gray-600 rounded-md hover:bg-gray-500 transition">
            취소
          </button>
        </div>
      </div>
    </div>
  );
}
