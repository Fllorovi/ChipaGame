
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export default function PromoPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const router = useRouter();
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const video = videoRef.current;

    if (!video) return;

    video.play().catch(async (error) => {
      console.warn("Автозапуск со звуком запрещён:", error);

      video.muted = true;
      setMuted(true);

      try {
        await video.play();
      } catch (mutedError) {
        console.error("Не удалось запустить промо:", mutedError);
      }
    });
  }, []);

  const handleEnableSound = async () => {
    const video = videoRef.current;

    if (!video) return;

    video.muted = false;

    try {
      await video.play();
      setMuted(false);
    } catch (error) {
      console.error("Не удалось включить звук:", error);
    }
  };

  const handleVideoEnd = () => {
    router.replace("/round1");
  };

  return (
    <main
      className="fixed inset-0 z-50 h-screen w-screen overflow-hidden bg-black"
      onClick={muted ? handleEnableSound : undefined}
    >
      <video
        ref={videoRef}
        className="h-full w-full object-cover"
        src="/videos/intro.mp4"
        autoPlay
        playsInline
        controls={false}
        onEnded={handleVideoEnd}
      />

      {muted && (
        <button
          type="button"
          onClick={handleEnableSound}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 rounded-xl border border-white/30 bg-black/70 px-6 py-3 text-sm font-bold text-white backdrop-blur"
        >
          Включить звук
        </button>
      )}
    </main>
  );
}
