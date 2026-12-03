"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import Search from "./Search";

const menus = [
  { id: "board", name: "게시판", links: [
    { label: "자유", route: "/board/free" },
    { label: "캐릭터", route: "/board/character" },
    { label: "사전", route: "/board/item" },
    { label: "히스토리", route: "/board/history" },
  ] },
  { id: "gallery", name: "갤러리", links: [
    { label: "캐릭터", route: "/gallery/library" },
    { label: "저장소", route: "/gallery/stock" },
    { label: "AI", route: "/gallery/ai" },
    { label: "폴더", route: "/gallery/folder" },
  ] },
  { id: "chat", name: "채팅", links: [
    { label: "공용 채팅", route: "/chat" },
  ] },
  { id: "search", name: "검색", links: [] },
] as const;

type MenuId = (typeof menus)[number]["id"] | "profile";
type OpenMenu = { id: MenuId; pinned: boolean };
const defaultPicture = "/default-profile.png";

export default function Navbar() {
  const { userData, logout } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState<OpenMenu | null>(null);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => { setOpen(null); }, [pathname]);

  const isOpen = open !== null;
  useEffect(() => {
    if (!isOpen) return;
    function dismissOutside(event: PointerEvent) {
      if (!nav.current?.contains(event.target as Node)) setOpen(null);
    }
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [isOpen]);

  function toggle(id: MenuId) {
    setOpen(previous => previous?.id === id && previous.pinned ? null : { id, pinned: true });
  }

  function closeWhenFocusLeaves(id: MenuId, event: React.FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setOpen(previous => previous?.id === id ? null : previous);
    }
  }

  if (pathname === "/login") return null;
  return (
    <nav
      ref={nav}
      aria-label="주 메뉴"
      className="w-full bg-black text-white border-b border-white/20 relative z-40 select-none"
      onPointerLeave={event => {
        if (event.pointerType === "mouse") setOpen(previous => previous?.pinned ? previous : null);
      }}
      onKeyDown={event => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          nav.current?.querySelector<HTMLButtonElement>(`#nav-trigger-${open.id}`)?.focus();
          setOpen(null);
        }
      }}
    >
      <div className="flex gap-1 px-2 md:px-6 py-3 items-center justify-between">
        <Link href="/" prefetch={false} onClick={() => setOpen(null)} className="text-lg sm:text-xl md:text-2xl font-bold hover:text-gray-300 transition">
          RPAVER
        </Link>

        <div className="flex gap-2 sm:gap-4 md:gap-6 text-sm md:text-lg font-medium items-center justify-center flex-grow">
          {menus.map(menu => {
            const expanded = open?.id === menu.id;
            const panelId = `nav-panel-${menu.id}`;
            return (
              <div key={menu.id} onBlur={event => closeWhenFocusLeaves(menu.id, event)}>
                <button
                  type="button"
                  id={`nav-trigger-${menu.id}`}
                  aria-expanded={expanded}
                  aria-controls={expanded ? panelId : undefined}
                  className={`py-1 transition whitespace-nowrap ${expanded ? "text-gold font-bold" : "hover:text-gold"}`}
                  onPointerEnter={event => {
                    if (event.pointerType === "mouse") {
                      setOpen(previous => previous?.id === menu.id ? previous : { id: menu.id, pinned: false });
                    }
                  }}
                  onClick={() => toggle(menu.id)}
                >{menu.name}</button>
                {expanded && (
                  <div
                    id={panelId}
                    onFocus={() => setOpen({ id: menu.id, pinned: true })}
                    className="absolute top-full inset-x-0 min-h-14 px-2 py-1 flex flex-wrap justify-center items-center gap-x-6 gap-y-1 bg-gradient-to-r from-blue-500 to-purple-500 font-bold"
                  >
                    {menu.id === "search" ? <Search onNavigate={() => setOpen(null)} /> : menu.links.map(link => (
                      <Link key={link.route} href={link.route} prefetch={false}
                        aria-current={pathname === link.route ? "page" : undefined}
                        className="py-2 hover:text-gold" onClick={() => setOpen(null)}>
                        {link.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="relative z-50" onBlur={event => closeWhenFocusLeaves("profile", event)}>
          {userData ? (
            <>
              <button
                type="button"
                id="nav-trigger-profile"
                aria-label="프로필 메뉴"
                aria-expanded={open?.id === "profile"}
                aria-controls={open?.id === "profile" ? "nav-panel-profile" : undefined}
                onClick={() => toggle("profile")}
                className="flex items-center gap-2 hover:scale-[1.05] transition"
              >
                <span className="hidden md:block text-sm text-gray-300">{userData.name || "-"}</span>
                <img
                  src={userData.picture || defaultPicture} width={40} height={40}
                  alt="" className="rounded-full w-10 border border-white/20 aspect-square object-cover"
                  onError={event => {
                    const picture = event.currentTarget;
                    if (picture.getAttribute("src") !== defaultPicture) picture.src = defaultPicture;
                  }}
                />
              </button>
              {open?.id === "profile" && (
                <div id="nav-panel-profile" className="absolute right-0 mt-2 w-40 bg-gray-800 border border-white/10 rounded-lg shadow-lg z-50">
                  <Link href="/profile" prefetch={false} onClick={() => setOpen(null)} className="block px-4 py-2 text-sm hover:bg-gray-700">내 정보</Link>
                  <button type="button" onClick={() => { setOpen(null); void logout(); }} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-700">로그아웃</button>
                </div>
              )}
            </>
          ) : (
            <Link href="/login" prefetch={false} className="block bg-gradient-to-r from-blue-500 to-purple-500 p-[2px] rounded-lg hover:scale-[1.05] transition">
              <span className="block bg-black text-white px-2 sm:px-5 py-2 rounded-md text-sm font-semibold">로그인</span>
            </Link>
          )}
        </div>
      </div>
      <div aria-hidden="true" className="absolute left-0 top-full w-full h-[2px] pointer-events-none bg-gradient-to-r from-blue-500 to-purple-500" />
    </nav>
  );
}
