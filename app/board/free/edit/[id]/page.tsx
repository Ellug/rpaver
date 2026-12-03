"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { db } from "@/libs/firebaseConfig";
import { arrayUnion, doc, getDoc, updateDoc } from "firebase/firestore";
import { usePostImages } from "@/utils/usePostImages";
import { useAuth } from "@/contexts/AuthContext";
import TiptapEditor from "@/components/TiptapEditor";
import { readPostContent } from "@/utils/postContent";
import LoadingModal from "@/components/LoadingModal";

export default function EditPostPage() {
  const { id } = useParams();
  return typeof id === "string" ? <PostEditor key={id} id={id} /> : null;
}

function PostEditor({ id }: { id: string }) {
  const router = useRouter();
  const { userData } = useAuth();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const { insertImages, preparePost } = usePostImages();
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const uid = userData?.uid;
  const admin = userData?.admin;

  useEffect(() => {
    if (!uid) return;
    let active = true;
    setReady(false);

    const fetchPost = async () => {
      setLoading(true);
      try {
        const docRef = doc(db, "free_board", id);
        const docSnap = await getDoc(docRef);
        if (!active) return;

        if (!docSnap.exists()) {
          alert("게시글을 찾을 수 없습니다.");
          router.back();
          return;
        }

        const postData = docSnap.data();

        if (postData.author !== uid && !admin) {
          alert("수정 권한이 없습니다.");
          router.back();
          return;
        }

        setTitle(postData.title);
        setContent(readPostContent(postData.content ?? "", Array.isArray(postData.images) ? postData.images : []));
        setReady(true);
      } catch (error) {
        console.error("🔥 게시글 불러오기 실패:", error);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchPost();
    return () => { active = false; };
  }, [id, uid, admin, router]);

  const handleUpdate = async () => {
    if (!userData) return alert("로그인이 필요합니다.");
    if (!title.trim() || !content.trim()) return alert("제목과 내용을 입력하세요.");
    setLoading(true);
  
    try {
      const docRef = doc(db, "free_board", id);
  
      const { ownedImagePaths, ...body } = await preparePost(content);
      await updateDoc(docRef, {
        title, ...body,
        ...(ownedImagePaths.length ? { ownedImagePaths: arrayUnion(...ownedImagePaths) } : {}),
      });

      alert("게시글이 수정되었습니다.");
      router.push(`/board/free/detail/${id}`);
    } catch (error) {
      console.error("🔥 게시글 수정 실패:", error);
      alert("게시글 수정 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };  

  return (
    <div className="max-w-7xl mx-auto p-6 bg-gray-900 text-white rounded-lg shadow-lg">
      {loading && <LoadingModal />}

      <h1 className="text-2xl font-bold mb-4">게시글 수정</h1>

      {/* 제목 입력 */}
      <input
        type="text"
        placeholder="제목을 입력하세요"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="w-full p-2 mb-4 bg-gray-700 rounded-md"
      />

      {/* 본문 입력 */}
      <TiptapEditor content={content} onChange={setContent} onImageUpload={(files, insert) => insertImages(id, files, insert)} />

      {/* 게시 버튼 */}
      <div className="flex justify-center mt-6">
        <button
          onClick={handleUpdate}
          disabled={loading || !ready}
          className="w-32 p-2 bg-blue-600 rounded-md hover:bg-blue-500 transition"
        >
          {loading ? "업데이트 중..." : "수정 완료"}
        </button>
      </div>
    </div>
  );
}
