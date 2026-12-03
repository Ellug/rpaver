import { ApiError, apiErrorResponse, readJsonObject, requireUser } from "@/libs/apiRequest";

const samplers = new Set(["Euler", "Euler A", "DPM++ 2M SDE", "DPM++ 2S a", "DPM++ 3M SDE"]);

function dimension(value: unknown) {
  return typeof value === "number" && value >= 512 && value <= 1216 && value % 64 === 0;
}

export async function POST(req: Request) {
  try {
    const uid = await requireUser(req);
    const { prompt, negative_prompt = "", steps, cfg_scale, width, height, sampler_index, scheduler = "Automatic" } =
      await readJsonObject(req);
    if (typeof prompt !== "string" || !prompt.trim() || typeof negative_prompt !== "string" ||
        typeof steps !== "number" || !Number.isInteger(steps) || steps < 10 || steps > 150 ||
        typeof cfg_scale !== "number" || cfg_scale < 1 || cfg_scale > 20 ||
        !dimension(width) || !dimension(height) || typeof sampler_index !== "string" || !samplers.has(sampler_index) ||
        (scheduler !== "Karras" && scheduler !== "Automatic")) {
      throw new ApiError(400, "프롬프트와 이미지 생성 설정을 확인해주세요.");
    }

    const response = await fetch(process.env.TXT2IMG_WORKER_URL ?? "https://rpavergen.loca.lt/txt2img", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid, prompt, negative_prompt, steps, cfg_scale, width, height, sampler_index, scheduler }),
      signal: AbortSignal.timeout(60_000),
    }).catch(() => {
      throw new ApiError(502, "이미지 생성 서버에 연결할 수 없습니다.");
    });
    await response.body?.cancel();
    if (!response.ok) throw new ApiError(502, "이미지 생성 서버가 요청을 처리하지 못했습니다.");
    return Response.json({ message: "이미지 생성 요청을 전송했습니다." }, { status: 202 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
