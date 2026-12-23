import Groq from "groq-sdk";
import { systemInstruction } from "./systemInstruction";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

async function getGroqChatCompletion(
  userText: string,
  images: string[],
  chatSummary: string
) {
  const aiResponse = await groq.chat.completions.create({
    model: "qwen/qwen3.8-27b",
    response_format: { type: "json_object" },
    reasoning_format: "hidden",
    messages: [
      {
        role: "system",
        content: `${systemInstruction}

Reply with a JSON object with the string keys "recommendation", "content" and "summary".

Previous conversation summary:
${chatSummary}`,
      },
      {
        role: "user",
        content: [
          { type: "text", text: userText || "Analyze the uploaded images." },
          ...images.map((url) => ({
            type: "image_url" as const,
            image_url: { url },
          })),
        ],
      },
    ],
  });

  return aiResponse.choices[0]?.message?.content;
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const userText = String(formData.get("prompt") ?? "").trim();
    const chatSummary = String(formData.get("summary") ?? "");
    const files = formData
      .getAll("images")
      .filter((item): item is File => item instanceof File);

    if (!userText && !files.length) {
      return Response.json({ error: "Empty message" }, { status: 400 });
    }
    if (files.length > 3 || files.some((f) => !f.type.startsWith("image/"))) {
      return Response.json({ error: "Send up to 3 images" }, { status: 400 });
    }

    const images = await Promise.all(
      files.map(async (file) => {
        const buffer = Buffer.from(await file.arrayBuffer());
        return `data:${file.type};base64,${buffer.toString("base64")}`;
      })
    );

    const reply = await getGroqChatCompletion(userText, images, chatSummary);

    if (!reply) {
      return Response.json({ error: "AI response failed" }, { status: 502 });
    }

    return Response.json(JSON.parse(reply));
  } catch (error) {
    console.error("API Error:", error);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
