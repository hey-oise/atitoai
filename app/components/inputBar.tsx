 "use client";

import { ImagePlus, Send } from "lucide-react";
import { useRef, useState, useEffect } from "react";

// Shrinks large photos so the upload stays small.
async function compressImage(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff"; // JPEG has no transparency
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85)
    );
    return blob ? new File([blob], "image.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export default function Input() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [displayImg, setDisplayImg] = useState<string[]>([]);
  const [prompt, setPrompt] = useState("");
  const [img, setImg] = useState<File[]>([]);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  const sendMessage = async () => {
    if (isLoading || (!prompt.trim() && !img.length)) return;
    setIsLoading(true);

    try {
      const chatSummary = sessionStorage.getItem("chatSummary") || "";
      const chat = JSON.parse(sessionStorage.getItem("chat") || "[]");

      const body = new FormData();
      body.append("prompt", prompt);
      body.append("summary", chatSummary);
      const compressed = await Promise.all(img.map(compressImage));
      compressed.forEach((file) => body.append("images", file));

      const res = await fetch("/api/ai", { method: "POST", body });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const aiReply = await res.json();

     // alert(`${aiReply.recommendation} ${aiReply.content}`);

      sessionStorage.setItem(
        "chat",
        JSON.stringify([
          ...chat,
          { role: "user", text: prompt, imageCount: img.length },
          {
            role: "assistant",
            text: aiReply.response,
            recommendation: aiReply.recommendation,
          },
        ])
      );
      sessionStorage.setItem("chatSummary", aiReply.summary || chatSummary);

      displayImg.forEach((url) => URL.revokeObjectURL(url));
      setPrompt("");
      setImg([]);
      setDisplayImg([]);
    } catch (error) {
      console.error(error);
      alert("Couldn't send your message. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;

    const updatePosition = () => {
      const height = window.innerHeight - viewport.height - viewport.offsetTop;
      setKeyboardHeight(Math.max(0, height));
    };

    updatePosition();
    viewport.addEventListener("resize", updatePosition);
    viewport.addEventListener("scroll", updatePosition);

    return () => {
      viewport.removeEventListener("resize", updatePosition);
      viewport.removeEventListener("scroll", updatePosition);
    };
  }, []);

  // Free preview URLs only when the component unmounts.
  const urlsRef = useRef<string[]>([]);
  useEffect(() => {
    urlsRef.current = displayImg;
  }, [displayImg]);
  useEffect(() => {
    return () => urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;

    const remainingSlots = 3 - img.length;
    if (files.length > remainingSlots) {
      alert(`You can only add ${remainingSlots} more image(s).`);
    }
    const selected = files.slice(0, remainingSlots);

    setImg((prev) => [...prev, ...selected]);
    setDisplayImg((prev) => [
      ...prev,
      ...selected.map((file) => URL.createObjectURL(file)),
    ]);
  };

  const removeImage = (index: number) => {
    URL.revokeObjectURL(displayImg[index]);
    setDisplayImg((prev) => prev.filter((_, i) => i !== index));
    setImg((prev) => prev.filter((_, i) => i !== index));
  };

  const canSend = !isLoading && (prompt.trim().length > 0 || img.length > 0);

  return (
    <div
      style={{ bottom: `${keyboardHeight + 20}px` }}
      className="bg-slate-800 fixed left-7 right-7 min-h-12 p-4 rounded-3xl shadow-lg z-50 border border-slate-800 transition-all duration-300"
    >
      {displayImg.length > 0 && (
        <div className="mb-3 flex flex-row gap-2">
          {displayImg.map((url, index) => (
            <div key={url} className="relative">
              <img
                src={url}
                className="w-16 h-16 rounded-2xl object-cover"
                alt={`Preview ${index + 1}`}
              />
              <button
                type="button"
                disabled={isLoading}
                onClick={() => removeImage(index)}
                aria-label={`Remove image ${index + 1}`}
                className="absolute -top-2 -right-2 bg-black text-white rounded-full w-6 h-6 flex items-center justify-center"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-row gap-2 items-center text-slate-300 justify-between">
        <input
          type="file"
          ref={fileRef}
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleImageChange}
        />
        <button
          type="button"
          disabled={isLoading || img.length >= 3}
          onClick={() => fileRef.current?.click()}
          aria-label="Add images"
          className="disabled:text-slate-600"
        >
          <ImagePlus size={20} />
        </button>

        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) sendMessage();
          }}
          disabled={isLoading}
          type="text"
          placeholder={isLoading ? "Analyzing..." : "Ask AI to analyze a trade..."}
          className="border-none outline-0 w-full bg-transparent"
        />

        <button
          type="button"
          onClick={sendMessage}
          disabled={!canSend}
          aria-label="Send"
          className="rounded-2xl p-1 disabled:opacity-30"
        >
          <Send size={20} />
        </button>
      </div>
    </div>
  );
}
