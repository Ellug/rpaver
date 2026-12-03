"use client";

import React, { useEffect, useRef, useState } from "react";
import { collection, query, orderBy, limit, startAfter, getDocs, type QueryDocumentSnapshot } from "firebase/firestore";
import { db } from "@/libs/firebaseConfig";
import { useRouter } from "next/navigation";
import { useUserProfiles } from "@/utils/useUserProfiles";
import LoadingModal from "@/components/LoadingModal";

type Post = {
  id: string;
  title: string;
  authorUid: string;
  views: number;
  likes: number;
  comments: number;
  createdAt: number;
};

const PAGE_SIZE = 20;
type PostPage = { posts: Post[]; nextCursor: QueryDocumentSnapshot | null };

async function loadPage(cursor?: QueryDocumentSnapshot | null): Promise<PostPage> {
  const postsQuery = query(collection(db, "free_board"), orderBy("createdAt", "desc"),
    ...(cursor ? [startAfter(cursor)] : []), limit(PAGE_SIZE + 1));
  const snapshot = await getDocs(postsQuery);
  const posts = snapshot.docs.slice(0, PAGE_SIZE).map(doc => {
    const data = doc.data();
    return {
      id: doc.id, title: data.title || "제목 없음", authorUid: data.author || "",
      views: data.views || 0,
      likes: Array.isArray(data.likes) ? data.likes.length : 0,
      comments: Array.isArray(data.comments) ? data.comments.length : 0,
      createdAt: data.createdAt?.toMillis?.() ?? 0,
    };
  });
  return { posts, nextCursor: snapshot.size > PAGE_SIZE ? snapshot.docs[PAGE_SIZE - 1] : null };
}

export default function FreeBoard() {
  const router = useRouter();
  const [pageIndex, setPageIndex] = useState(0);
  const [page, setPage] = useState<PostPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const pages = useRef<PostPage[]>([]);
  const pending = useRef(new Map<number, Promise<PostPage>>());
  const authorIds = React.useMemo(() => page?.posts.map(post => post.authorUid) ?? [], [page]);
  const users = useUserProfiles(authorIds);

  useEffect(() => {
    let active = true;
    setFailed(false);
    const cached = pages.current[pageIndex];
    if (cached) {
      setPage(cached);
      return;
    }
    setPage(null);
    let request = pending.current.get(pageIndex);
    if (!request) {
      request = loadPage(pages.current[pageIndex - 1]?.nextCursor);
      pending.current.set(pageIndex, request);
    }
    request.then(result => {
      pages.current[pageIndex] = result;
      if (active) setPage(result);
    }).catch(() => {
      if (active) setFailed(true);
    }).finally(() => pending.current.delete(pageIndex));
    return () => { active = false; };
  }, [pageIndex, attempt]);

  // 게시글 클릭 시 상세 페이지 이동
  const handleRowClick = (id: string) => {
    router.push(`/board/free/detail/${id}`);
  };

  // 🔹 테이블 헤더 데이터 배열
  const tableHeaders = [
    { key: "title", label: "제목", className: "w-auto text-left" },
    { key: "author", label: "작성자", className: "w-36 text-left" },
    { key: "views", label: "조회수", className: "w-20 text-center max-md:hidden" },
    { key: "likes", label: "좋아요", className: "w-20 text-center max-md:hidden" },
    { key: "comments", label: "댓글", className: "w-20 text-center max-md:hidden" },
    { key: "createdAt", label: "등록일", className: "w-32 text-center max-md:hidden" },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {!page && !failed && <LoadingModal />}
      {failed && <p role="alert">게시글을 불러오지 못했습니다. <button className="underline" onClick={() => setAttempt(n => n + 1)}>다시 시도</button></p>}

      <div className="flex flex-col md:flex-row gap-4 justify-between mb-4">
        <h1 className="text-2xl font-bold mb-4">자유 게시판</h1>

        {/* 글쓰기 버튼 */}
        <button
          onClick={() => router.push("/board/free/add")}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-500 transition"
        >
          글쓰기
        </button>
      </div>

      {/* 게시글 목록 */}
      <div className="overflow-x-auto text-sm">
        <table className="w-full border border-gray-800 table-fixed">
          <thead>
            <tr className="bg-gray-900 text-white">
              {tableHeaders.map((header) => (
                <th key={header.key} className={`border px-4 py-3 ${header.className}`}>
                  {header.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {page?.posts.map((post) => {
              const author = users[post.authorUid] || { name: "알 수 없음", picture: "/default-profile.png" };
              const rowData = [
                { key: "title", value: post.title, className: "text-left truncate" },
                {
                  key: "author",
                  value: (
                    <div className="flex items-center gap-2">
                      <img src={author.picture || "/default-profile.png"} alt={author.name} className="w-6 h-6 rounded-full" />
                      <span className="truncate">{author.name}</span>
                    </div>
                  ),
                  className: "text-left",
                },
                { key: "views", value: post.views, className: "text-center max-md:hidden" },
                { key: "likes", value: post.likes, className: "text-center max-md:hidden" }, // 배열 길이로 변환된 값
                { key: "comments", value: post.comments, className: "text-center max-md:hidden" }, // 배열 길이로 변환된 값
                { key: "createdAt", value: new Date(post.createdAt).toLocaleDateString("ko-KR"), className: "text-center text-gray-400 max-md:hidden" },
              ];

              return (
                <tr key={post.id} onClick={() => handleRowClick(post.id)} className="hover:bg-gray-800 cursor-pointer">
                  {rowData.map((data) => (
                    <td key={data.key} className={`border px-4 py-3 ${data.className}`}>
                      {data.value}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <nav aria-label="게시글 페이지" className="flex items-center justify-center mt-4 gap-3">
        <button disabled={pageIndex === 0} onClick={() => setPageIndex(i => i - 1)}
          className="px-3 py-1 bg-gray-700 rounded-md disabled:opacity-40">이전</button>
        <span aria-live="polite">{pageIndex + 1}페이지</span>
        <button disabled={!page?.nextCursor} onClick={() => setPageIndex(i => i + 1)}
          className="px-3 py-1 bg-gray-700 rounded-md disabled:opacity-40">다음</button>
      </nav>
    </div>
  );
}
