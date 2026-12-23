import { useRef, useState } from 'react';
import { Play } from 'lucide-react';

/** The Ignite video. Nothing downloads until someone presses play. */
export default function AboutVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  return (
    <section className="px-4 py-16 md:py-24" aria-labelledby="video-heading">
      <h2 id="video-heading" className="text-balance text-center font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-5xl/[1.35]">Ignite in two and a half minutes</h2>
      <div className="relative mx-auto mt-10 aspect-video max-w-5xl overflow-hidden rounded-[2rem] bg-[var(--text-charcoal)] shadow-xl">
        <video ref={video} src="/video/ignite.mp4" poster="/video/ignite-poster.webp" controls={started} preload="none" playsInline onPlay={() => setStarted(true)} aria-label="Who we are, how the courses work and how Sol keeps students safe. The captions are part of the video." className="h-full w-full" />
        {!started && (
          <button type="button" aria-label="Play the Ignite video" onClick={() => { setStarted(true); void video.current?.play(); }} className="group absolute inset-0 flex items-end justify-center pb-[3.5%]">
            <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--primary-orange)] px-6 text-lg font-bold text-white shadow-button-depth transition-transform group-hover:scale-110 md:min-h-16 md:px-9 md:text-2xl"><Play className="h-5 w-5 fill-current md:h-7 md:w-7" />Watch</span>
          </button>
        )}
      </div>
    </section>
  );
}
