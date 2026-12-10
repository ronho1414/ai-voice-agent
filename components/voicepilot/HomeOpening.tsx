"use client";

import { useRef, useState } from "react";
import { VoiceWave } from "./VoiceWave";

const features = [
  {
    label: "即時語音",
    title: "極速流暢真人對答",
    image: "voice.webp",
    description: "客人一講完，AI 就接住答。雙軌並行處理，對答更自然。",
  },
  {
    label: "三語接待",
    title: "三語即時切換",
    image: "languages.webp",
    description: "廣東話、普通話、英文都聽得明，客人中英夾雜都可以自然接住傾。",
  },
  {
    label: "同步帶路",
    title: "網頁導航",
    image: "navigation.webp",
    description: "客人問價錢或者想預約，AI 可以一邊答，一邊帶佢去價目表或者預約頁。",
  },
  {
    label: "企業知識庫",
    title: "根據企業資料回答",
    image: "knowledge.webp",
    description: "用你提供嘅價目表、服務手冊同常見問題作答，遇到未能確認嘅查詢就交畀同事跟進。",
  },
] as const;

const languages = { yue: "廣東話", zh: "普通話", en: "English" } as const;
type Language = keyof typeof languages;

export function HomeOpening() {
  const [expanded, setExpanded] = useState(0);
  const [sample, setSample] = useState<Language | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  function playSample(language: Language) {
    const audio = audioRef.current;
    if (!audio) return;
    setSample(language);
    audio.src = `/clips/greeting_${language}.mp3`;
    void audio.play().catch(() => {
      // The audio controls remain available if autoplay is blocked.
    });
  }

  return (
    <>
      <section id="hero" className="orai-home-opening" aria-labelledby="orai-home-title">
        <div className="orai-home-copy">
          <h1 id="orai-home-title"><span>每一通來電</span><br />都有 AI 接聽</h1>
          <div>
            <p>Orai 用廣東話、普通話同英文接待客人，<br className="orai-home-copy-break" />幫你解答查詢、安排預約。</p>
            <div className="orai-home-actions">
              <button type="button" className="orai-home-pill" onClick={() => {
                dialogRef.current?.showModal();
                playSample("yue");
              }}>
                <span className="orai-home-play-bars" aria-hidden="true"><i /><i /><i /><i /><i /></span>
                試聽 AI 接待
              </button>
              <a href="#features">探索功能 <span aria-hidden="true">↓</span></a>
            </div>
          </div>
        </div>
        <VoiceWave />
      </section>
      <section id="features" className="orai-home-features" aria-label="Orai 核心功能">
        {features.map(({ label, title, image, description }, index) => (
          <button
            key={title}
            type="button"
            className="orai-home-tile"
            aria-expanded={expanded === index}
            aria-controls={`orai-feature-${index}`}
            onClick={() => setExpanded(index)}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse" && window.matchMedia("(min-width: 901px)").matches) {
                setExpanded(index);
              }
            }}
            style={{ backgroundImage: `url(/orai-home/${image})` }}
          >
            <span className="orai-home-tile-caption">
              <span>{label}</span>
              <strong>{title}</strong>
              <span id={`orai-feature-${index}`} className="orai-home-tile-detail" hidden={expanded !== index}>
                {description}
              </span>
            </span>
          </button>
        ))}
      </section>
      <dialog
        ref={dialogRef}
        className="orai-home-samples"
        aria-labelledby="orai-samples-title"
        onClose={() => audioRef.current?.pause()}
      >
        <button type="button" className="orai-home-close" aria-label="關閉試聽" onClick={() => dialogRef.current?.close()}>×</button>
        <h2 id="orai-samples-title">試聽 AI 接待</h2>
        <div className="orai-home-languages" aria-label="錄音語言">
          {(Object.keys(languages) as Language[]).map((language) => (
            <button key={language} type="button" aria-pressed={sample === language} onClick={() => playSample(language)}>
              {languages[language]}
            </button>
          ))}
        </div>
        <audio ref={audioRef} controls preload="none" aria-label="AI 接待示範錄音" />
        <button type="button" className="orai-home-live" data-voice-trigger="true" onClick={() => {
          dialogRef.current?.close();
          window.handleVoiceDemoTrigger?.();
        }}>
          同 AI 專員即時對話 <span aria-hidden="true">↗</span>
        </button>
      </dialog>
    </>
  );
}
