"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { db } from "@/libs/firebaseConfig";
import { collection, doc, setDoc, Timestamp } from "firebase/firestore";
import { useAuth } from "@/contexts/AuthContext";
import TiptapEditor from "@/components/TiptapEditor";
import { usePostImages } from "@/utils/usePostImages";
import LoadingModal from "@/components/LoadingModal";

export default function AddPostPage() {
  const router = useRouter();
  const { userData } = useAuth();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [postRef] = useState(() => doc(collection(db, "free_board")));
  const { insertImages, preparePost } = usePostImages();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!userData) return alert("로그인이 필요합니다.");
    if (!title.trim() || !content.trim()) return alert("제목과 내용을 입력하세요.");
    setLoading(true);
  
    try {
      const body = await preparePost(content);
      await setDoc(postRef, {
        title,
        ...body,
        author: userData.uid,
        views: 0,
        likes: [],
        comments: [],
        createdAt: Timestamp.now(),
      });
  
      alert("게시글이 등록되었습니다.");
      router.back();
    } catch (error) {
      console.error("게시글 업로드 실패:", error);
      alert("게시글을 저장하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  };
  

  return (
    <div className="max-w-7xl mx-auto p-6 bg-gray-900 text-white rounded-lg shadow-lg">
      {loading && <LoadingModal />}

      <h1 className="text-2xl font-bold mb-4">새 게시글 작성</h1>

      {/* 제목 입력 */}
      <input
        type="text"
        placeholder="제목을 입력하세요"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="w-full p-2 mb-4 bg-gray-700 rounded-md"
      />

      {/* 본문 입력 */}
      <TiptapEditor content={content} onChange={setContent} onImageUpload={(files, insert) => insertImages(postRef.id, files, insert)} />

      {/* 게시 버튼 */}
      <div className="flex justify-center mt-6">
        <button
          onClick={handleSubmit}
          disabled={loading}
          className="w-32 p-2 bg-blue-600 rounded-md hover:bg-blue-500 transition"
        >
          게시
        </button>
      </div>
    </div>
  );
}
