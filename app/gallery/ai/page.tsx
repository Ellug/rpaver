"use client";

import React, { useEffect, useRef, useState } from 'react';
import { collection, getDocs, query, orderBy, doc, deleteDoc, limit, startAfter, type QueryDocumentSnapshot } from 'firebase/firestore';
import { db, storage } from '@/libs/firebaseConfig';
import { ref, deleteObject } from 'firebase/storage';
import { FirebaseError } from 'firebase/app';
import LoadingModal from '@/components/LoadingModal';
import { useUserProfiles } from "@/utils/useUserProfiles";
import { useAuth } from "@/contexts/AuthContext";
import LazyImage from '@/components/LazyImage';

type ImageData = {
  id: string;
  imageUrl: string;
  prompt: string;
  createdAt: {
    seconds: number;
    nanoseconds: number;
  };
  uid: string;
};

const VertexGalleryPage = () => {
  const { userData } = useAuth();
  const [images, setImages] = useState<ImageData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<ImageData | null>(null);
  const users = useUserProfiles([selectedImage?.uid]);

  const [cursor, setCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const lastDocument = useRef<QueryDocumentSnapshot | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const pageSize = 25;
    setIsLoading(true);
    setLoadError(false);

    async function fetchPage() {
      try {
        const q = query(collection(db, "generator"), orderBy("createdAt", "desc"),
          ...(cursor ? [startAfter(cursor)] : []), limit(pageSize));
        const snapshot = await getDocs(q);
        if (!active) return;
        const page = snapshot.docs.map(document => ({
          ...document.data() as Omit<ImageData, "id">,
          id: document.id,
        }));
        lastDocument.current = snapshot.docs.at(-1) ?? null;
        setHasMore(snapshot.size === pageSize);
        setImages(previous => {
          if (!cursor) return page;
          const existing = new Set(previous.map(image => image.id));
          return [...previous, ...page.filter(image => !existing.has(image.id))];
        });
      } catch (error) {
        console.error("이미지를 불러오지 못했습니다.", error);
        if (active) setLoadError(true);
      } finally {
        if (active) setIsLoading(false);
      }
    }
    fetchPage();
    return () => { active = false; };
  }, [cursor, attempt]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const observer = new ResizeObserver(entries => {
      const style = getComputedStyle(grid);
      const rowGap = parseFloat(style.rowGap);
      const rowHeight = parseFloat(style.gridAutoRows);
      for (const { target, contentRect } of entries) {
        const item = target.parentElement;
        const span = Math.ceil((contentRect.height + rowGap) / (rowHeight + rowGap));
        if (item) item.style.gridRowEnd = `span ${Math.max(1, span)}`;
      }
    });
    grid.querySelectorAll(".content").forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, [images]);

  // 삭제 기능
  const handleDelete = async (image: ImageData) => {
    if (!userData) {
      alert("로그인이 필요합니다.");
      return;
    }

    const isAuthor = userData.uid === image.uid;
    const isAdmin = userData.admin;

    if (!isAuthor && !isAdmin) {
      alert("삭제 권한이 없습니다.");
      return;
    }

    const confirm = window.confirm("정말로 이 이미지를 삭제하시겠습니까?");
    if (!confirm) return;

    try {
      const fileName = ref(storage, image.imageUrl).name;
      const storageRef = ref(storage, `generator/${image.uid}/${fileName}`);
      await deleteObject(storageRef).catch(error => {
        if (!(error instanceof FirebaseError && error.code === "storage/object-not-found")) throw error;
      });
      await deleteDoc(doc(db, "generator", image.id));

      setImages((prev) => prev.filter((img) => img.id !== image.id));
      setSelectedImage(null);

      alert("삭제 완료");
    } catch (error) {
      console.error("삭제 실패:", error);
      alert("삭제 중 오류가 발생했습니다.");
    }
  };

  return (
    <div className="p-6 w-full">
      {isLoading && <LoadingModal />}

      <div
        ref={gridRef}
        className="grid grid-cols-2 md:grid-cols-5 gap-6 auto-rows-[8px]"
      >
        {images.map((image) => (
          <div key={image.id} className="overflow-hidden rounded-md">
            <LazyImage
              src={image.imageUrl}
              alt={image.prompt}
              onClick={() => setSelectedImage(image)}
            />
          </div>
        ))}
      </div>

      {loadError ? (
        <button className="mt-4" onClick={() => setAttempt(value => value + 1)}>이미지를 불러오지 못했습니다. 다시 시도</button>
      ) : hasMore && (
        <button disabled={isLoading} className="mt-4 px-4 py-2 rounded bg-gray-700 text-white" onClick={() => setCursor(lastDocument.current)}>
          이미지 더 보기
        </button>
      )}
      {/* 모달 */}
      {selectedImage && (
        <div className="fixed inset-0 bg-gray-900 bg-opacity-95 flex flex-col items-center justify-center z-50 p-4">
          <img src={selectedImage.imageUrl} alt={selectedImage.prompt} className="max-w-xl max-h-[40vh] md:max-h-[60vh] rounded-md border border-gray-700 mb-8" />
          
          {/* 작성자 정보 */}
          <div className="flex items-center gap-2 mb-2">
            {users[selectedImage.uid]?.picture ? (
              <img src={users[selectedImage.uid].picture} alt={users[selectedImage.uid].name} className="w-6 h-6 md:w-12 md:h-12 rounded-full" />
            ) : (
              <div className="w-6 h-6 md:w-12 md:h-12 rounded-full bg-gray-600" />
            )}
            <span className="text-md md:text-xl text-gray-300">{users[selectedImage.uid]?.name || "Unknown"}</span>

            <p className="text-sm md:text-lg text-gray-400 ml-8">{new Date(selectedImage.createdAt.seconds * 1000).toLocaleString()}</p>
          </div>

          <p className="w-fuill md:w-[60%] text-xs md:text-lg text-white text-center my-8"><strong>Prompt:</strong> {selectedImage.prompt}</p>

          <div className="flex gap-4">
            {/* <button
              onClick={() => handleReusePrompt(selectedImage.prompt)}
              className="bg-gradient-to-r from-blue-500 to-purple-500 text-white py-2 px-4 rounded-md hover:opacity-90 transition"
            >
              이 프롬프트로 생성하기
            </button> */}

            {(userData?.uid === selectedImage.uid || userData?.admin) && (
              <button
                onClick={() => handleDelete(selectedImage)}
                className="bg-red-600 text-white py-2 px-4 rounded-md hover:opacity-90 transition"
              >
                삭제
              </button>
            )}

            <button
              onClick={() => setSelectedImage(null)}
              className="bg-gray-600 text-white py-2 px-4 rounded-md hover:opacity-80 transition"
            >
              닫기
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default VertexGalleryPage;
