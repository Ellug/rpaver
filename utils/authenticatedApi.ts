import { auth } from "@/libs/firebaseApp";

export async function postAuthenticatedJson(path: `/api/${string}`, body: unknown): Promise<Response> {
  const user = auth.currentUser;
  if (!user) throw new Error("로그인이 필요합니다.");

  return fetch(path, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}
