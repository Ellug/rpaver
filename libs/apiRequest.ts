import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getAdminApp } from "@/libs/firebaseAdmin";

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export async function requireUser(req: Request) {
  const token = req.headers.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) throw new ApiError(401, "로그인이 필요합니다.");

  const app = getAdminApp();
  const auth = getAuth(app);
  const user = await auth.verifyIdToken(token).catch(() => {
    throw new ApiError(401, "인증 정보를 확인할 수 없습니다. 다시 로그인해주세요.");
  });
  return user.uid;
}

export async function requireAdmin(uid: string) {
  const profile = await getFirestore(getAdminApp()).collection("users").doc(uid).get();
  if (profile.get("admin") !== true) throw new ApiError(403, "이 경로의 파일을 이동하려면 관리자 권한이 필요합니다.");
}

export async function readJsonObject(req: Request): Promise<Record<string, unknown>> {
  const body: unknown = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError(400, "올바른 JSON 요청이 필요합니다.");
  }
  return body as Record<string, unknown>;
}

export function apiErrorResponse(error: unknown) {
  if (error instanceof ApiError) {
    return Response.json({ success: false, error: error.message }, { status: error.status });
  }
  console.error("서버 요청 처리 오류", error instanceof Error ? error.name : "UnknownError");
  return Response.json({ success: false, error: "서버 요청을 처리할 수 없습니다." }, { status: 500 });
}
