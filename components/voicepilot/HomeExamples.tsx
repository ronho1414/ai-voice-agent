"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./home-examples.module.css";

const stages = {
  price: {
    question: "第一次試做幾錢呀？有冇額外收費？",
    reply: "新客試做 HK$980，全包冇額外收費。你想約邊間分店？我可以幫你睇吓有咩時段。",
  },
  availability: {
    question: "我想約星期六下晝，尖沙咀分店有位嗎？",
    reply: "尖沙咀分店星期六下晝兩點半同四點都有位。你想揀邊個時段？我可以幫你填入預約表。",
  },
} as const;

type BookingStage = { step: "price" | "availability" } | { step: "summary"; time: string };

function ExampleCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <article className={styles.card}>
      <div className={styles.caption}>
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
      <div className={styles.scene}>
        <div className={styles.panel}>{children}</div>
      </div>
    </article>
  );
}

function BookingExample() {
  const [stage, setStage] = useState<BookingStage>({ step: "price" });
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const movedFocus = useRef(false);
  const nextAction = useRef<HTMLButtonElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const dialogue = stage.step === "summary"
    ? {
      question: `我想揀 ${stage.time}，唔該。`,
      reply: `已經幫你預約好喇！星期六 ${stage.time}，尖沙咀分店見。`,
    }
    : stages[stage.step];

  useEffect(() => {
    if (movedFocus.current) nextAction.current?.focus({ preventScroll: true });
  }, [stage.step]);

  function changeStage(next: BookingStage) {
    movedFocus.current = true;
    audio.current?.pause();
    if (audio.current) audio.current.currentTime = 0;
    setAudioError(false);
    setStage(next);
  }

  async function toggleSample() {
    const sample = audio.current;
    if (!sample) return;
    if (!sample.paused) {
      sample.pause();
      return;
    }
    try {
      setAudioError(false);
      await sample.play();
    } catch {
      setAudioError(true);
    }
  }

  return (
    <ExampleCard title="查詢及預約" description="即時答價錢同服務查詢，帶客人揀時間。">
      <div className={styles.row}>
        <span className={styles.avatar} aria-hidden="true"><i /><i /><i /><i /><i /></span>
        <strong>Orai 美容</strong>
        <small>對話示範</small>
      </div>
      <div className={styles.dialogue} aria-live="polite">
        <p className={`${styles.bubble} ${styles.question}`}>{dialogue.question}</p>
        <p className={styles.bubble}>{dialogue.reply}</p>
      </div>
      <audio
        ref={audio}
        src="/clips/booking_demo_yue.mp3"
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      {stage.step === "availability" ? (
        <>
          <div className={styles.slots} role="group" aria-label="示範預約時段">
            {["14:30", "16:00"].map((time, index) => (
              <button
                key={time}
                ref={index === 0 ? nextAction : undefined}
                type="button"
                onClick={() => changeStage({ step: "summary", time })}
              >
                {time}
              </button>
            ))}
          </div>
          <button type="button" className={styles.voiceReply} onClick={toggleSample}>
            {playing ? "暫停錄音" : "試聽預約提示"}
          </button>
          {audioError && <small role="status">播放唔到，請再試一次。</small>}
        </>
      ) : (
        <button
          ref={nextAction}
          className={styles.action}
          type="button"
          onClick={() => changeStage({ step: stage.step === "price" ? "availability" : "price" })}
        >
          {stage.step === "price" ? "問星期六有冇位" : "重新示範"}
        </button>
      )}
    </ExampleCard>
  );
}

function MerchantShowcase() {
  return (
    <section id="merchant" className={styles.merchant} aria-labelledby="merchant-heading">
      <div className={styles.merchantCopy}>
        <h2 id="merchant-heading">登入商戶後台，一處管理</h2>
        <p>睇返 AI 接待咗邊啲客人、跟進到邊一步，亦可以自己更新 AI 用嚟答客人嘅資料。</p>
        <dl>
          <div><dt>查看通話同留言</dt><dd>翻查錄音同對話摘要，喺 WhatsApp 收件匣接手跟進。</dd></div>
          <div><dt>管理預約</dt><dd>查看新預約，確認時段或者安排改期。</dd></div>
          <div><dt>更新知識庫</dt><dd>上載價目表同常見問題，等 AI 按最新資料回答。</dd></div>
        </dl>
        <Link className={styles.merchantLink} href="/dashboard">
          登入商戶後台 <span aria-hidden="true">↗</span>
        </Link>
      </div>
      <div className={styles.portal} aria-label="Orai 商戶後台示範">
        <div className={styles.portalTop}><strong>Orai 商戶後台</strong><small>示範資料</small></div>
        <div className={styles.portalBody}>
          <div className={styles.portalRail}>
            <span>營運總覽</span><span>通話紀錄</span><span>預約管理</span><span>WhatsApp</span><span>知識庫</span>
          </div>
          <div className={styles.portalContent}>
            <h3>營運總覽</h3>
            <dl className={styles.portalMetrics}>
              <div><dt>已接通話</dt><dd>24</dd></div>
              <div><dt>新預約</dt><dd>6</dd></div>
              <div><dt>待跟進</dt><dd>2</dd></div>
            </dl>
            <div className={styles.portalLog}>
              <h4>最近動態</h4>
              <p><span>深層補濕護理 · 星期六 14:30</span><b>待確認</b></p>
              <p><span>療程價錢查詢 · WhatsApp</span><b>已回覆</b></p>
              <p><span>護理指引 · 知識庫</span><b>已更新</b></p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function HomeExamples() {
  return (
    <>
      <section id="examples" className={styles.examples} aria-labelledby="example-heading">
        <h2 id="example-heading">睇吓 Orai 點樣接待客人</h2>
        <div className={styles.cards}>
          <BookingExample />
          <ExampleCard title="用公司資料答問題" description="按你提供嘅價目表、服務資料同常見問題作答。">
            <div className={styles.row}><strong>企業知識庫</strong><small>資料示範</small></div>
            <ul className={styles.sources} aria-label="公司資料來源">
              <li>價目表</li><li>服務手冊</li><li>常見問題</li>
            </ul>
            <div className={styles.dialogue}>
              <p className={`${styles.bubble} ${styles.question}`}>做完深層補濕之後，可以即刻化妝嗎？</p>
              <p className={`${styles.bubble} ${styles.reply}`}>按店舖嘅護理指引，做完當日建議先唔好化妝。返到屋企可以用你平時用開嘅溫和保濕產品。</p>
            </div>
          </ExampleCard>
          <ExampleCard title="交畀真人跟進" description="遇到要同事處理嘅查詢，將重點同聯絡資料傳畀團隊。">
            <div className={styles.row}><strong>WhatsApp 跟進</strong><small>通知示範</small></div>
            <div className={styles.dialogue}>
              <p className={`${styles.bubble} ${styles.question}`}>可唔可以搵美容師聽日下晝打畀我？</p>
              <p className={styles.bubble}>可以呀。我會記低你想問療程啱唔啱敏感肌，同埋你聽日下晝方便接電話，交畀同事跟進。</p>
            </div>
            <div className={styles.booking}>
              <strong>畀同事嘅跟進重點</strong>
              <p>客人想先了解敏感肌適唔適合做深層補濕，可於聽日下晝回電。</p>
            </div>
            <ul className={styles.sources} aria-label="跟進資料"><li>對話摘要</li><li>聯絡資料</li></ul>
          </ExampleCard>
        </div>
      </section>
      <MerchantShowcase />
    </>
  );
}
