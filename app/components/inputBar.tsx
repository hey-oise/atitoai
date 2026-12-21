
"use client";
import { ImagePlus, Send } from "lucide-react";
import {useRef, useState, useEffect} from "react";

export default function Input() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [displayImg, setDisplayImg] = useState<string[]>();
  const [img, setImg] = useState<File[]>();
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const viewport = window.visualViewport;

    if (!viewport) return;

    const updatePosition = () => {
      const height =
        window.innerHeight - viewport.height - viewport.offsetTop;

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

  return (
    <div style={{ bottom: `${keyboardHeight + 20}px` }} className="bg-slate-800 fixed bottom-5 left-7 right-7 min-h-12 p-4 rounded-3xl shadow-lg z-auto border border-slate-800 transition-all duration-300">
      {displayImg?.length > 0 &&
      <div className="mb-3 flex flex-row gap-2">
        {displayImg.map((url, index) => {
        const key = index+1;
        return (
          <div key={index} className="relative">
            <img src={url} className="w-16 h-16 border-0 rounded-2xl" alt={ "preview " + key}/>
            <button
        type="button"
        onClick={() => {
          URL.revokeObjectURL(url);

          setDisplayImg((prev) =>
            prev.filter((_, i) => i !== index)
          );

          setImg((prev) =>
            prev.filter((_, i) => i !== index)
          );
        }}
        className="absolute -top-2 -right-2 bg-black text-white rounded-full w-6 h-6 flex items-center justify-center"
      >
        ×
      </button>
          </div>
        )
        })}
      </div>
      }
    <div className="flex flex-row gap-2 items-center text-slate-300 justify-between">
      
      <button disabled={img?.length > 2} type="button" onClick={() => fileRef?.current?.click()} className={`${img?.length > 2 && `text-slate-700`}`}>
        <input type="file" ref={fileRef} accept="image/*" multiple className={`hidden`} onChange={(e) => {
      const files = Array.from(e.target.files ?? []);
      if (files.length > 3) {
        alert("maximum image is 3");
        e.target.value = "";
        return;
      } else {
        setImg(files.map((file : File) => {
          async function toUrl() {
            const buffer = await file.arrayBuffer();
            const base64 = Buffer.from(buffer).toString("base64");
          return `data:${file.type};base64,${base64}`;
          }
        }));
        setDisplayImg(files.map((file) => URL.createObjectURL(file)));
      }
    }}/><ImagePlus size={20}/></button>
    <input type="text" placeholder="Ask AI to analyze a trade..." className=" border-none outline-0 w-full"/>
    <button className="hover:bg-slate-800 rounded-2xl p-1"><Send size={20}/></button>
    </div>
    </div>
  )
}
