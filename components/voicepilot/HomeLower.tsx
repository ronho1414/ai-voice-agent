"use client";

import { useState } from "react";
import "./lower.css";
import { FeatureArt } from "./FeatureArt";

const sectors = [
  ["零售電商","想買份生日禮物，今日拎唔拎到？","銅鑼灣店有現貨。我開個禮盒頁畀你睇，落單嗰陣揀門市自取就得。"],
  ["醫療診所","今晚收工之後仲睇唔睇到醫生？","門診今晚開到八點。七點半仲有位，要唔要幫你約？"],
  ["地產代理","呢個兩房有冇平面圖？星期日想睇樓。","我開咗平面圖畀你睇。星期日你想約幾點？我幫你留低時間，等經紀覆你。"],
  ["醫療美容","第一次做補濕護理幾錢？","新客試做價係 $980，包埋皮膚分析。想唔想睇吓邊間分店有位？"],
  ["教育培訓","小三英文班可唔可以試堂？","可以呀，星期六朝早十點有免費試堂。我帶你去報名頁，好唔好？"],
  ["旅遊酒店","我班機好夜先到，仲可唔可以入住？","可以，前台通宵有人。你預計幾點到？我幫你通知當值同事。"],
];

const weeks = [
  ["梳理客人常問嘅問題","同你睇一次網站、價目表同預約流程，定好邊啲查詢要交畀同事。"],
  ["設定聲線同知識庫","匯入公司資料，調校三語發音，再接駁你揀嘅網頁導航或預約功能。"],
  ["試用、驗收再上線","用真實場景試問。你滿意先接入網站，我哋會教團隊用後台。"],
];

function Industries() {
  const [active, select] = useState(0);
  const [sector, question, reply] = sectors[active];
  const [source, detail, outcome] = [
    ["門市庫存", "銅鑼灣店 · 禮盒有現貨", "已開啟禮盒頁，可揀門市自取"],
    ["門診時間表", "今晚 7:30 · 仲有位", "已提供時段，等客人確認"],
    ["樓盤資料", "兩房單位 · 平面圖", "已開啟平面圖，等客人揀睇樓時間"],
    ["療程價目表", "新客補濕護理 · $980", "已解答收費同療程內容"],
    ["課程時間表", "小三英文 · 星期六 10:00", "已提供免費試堂時段"],
    ["入住安排", "前台 · 24 小時有人", "已確認可以深夜入住"],
  ][active];
  return <section id="use-cases">
    <h2>你嘅行業，<wbr/>專屬嘅 AI 接待體驗</h2>
    <div className="sector-list" role="group" aria-label="揀行業">
      {sectors.map(([label], i) => <button type="button" key={label}
        aria-pressed={i === active} onClick={() => select(i)}>{label}</button>)}
    </div>
    <div className="sector-stage" aria-live="polite">
      <div className="sector-stack" key={sector}>
        <div className="sector-chat">
          <small>{sector} · 對話示範</small>
          <blockquote>{question}</blockquote>
          <div><strong>Orai</strong>　{reply}</div>
        </div>
        <div className="sector-check"><small>已核對{source}</small>{detail}</div>
        <div className="sector-result"><b aria-hidden="true">✓</b>{outcome}</div>
      </div>
    </div>
    <button type="button" className="story-action" onClick={() => document.getElementById("demo-booking-form")?.scrollIntoView()}>預約免費示範 <b aria-hidden="true">↓</b></button>
  </section>;
}

const whatsapp = "https://wa.me/85252922380?text=";
const demoLink = whatsapp + encodeURIComponent("你好，我想預約 Orai 語音 Demo。公司網站：");
const sampleLink = whatsapp + encodeURIComponent("你好，我想索取我公司網站嘅語音試聽。公司網站：");
const emailLink = "mailto:info@oraiservice.com?subject=" + encodeURIComponent("預約 Orai 語音 Demo");

export function HomeLower() {
  return <div className="orai-story">
    <Industries />
    <section aria-label="服務標準" className="story-pair">
      <article><FeatureArt language/><h2>支援廣東話、普通話、英語，中英夾雜</h2>
        <p>Orai 全天候用廣東話、普通話同英文接聽。客人夾住英文問，AI 都會跟住話題，用同一把聲接住答。</p></article>
      <article><FeatureArt/><h2>報價有根據，特例有人跟</h2>
        <p>價錢同條款跟返你提供嘅資料。客人有特別要求，Orai 會記低重點，交畀你嘅同事跟進。</p></article>
    </section>
    <section id="onboarding-timeline-about" className="story-plan">
      <div><h2>由準備到上線，<br/>一般要三星期</h2>
      <p>實際時間視乎資料準備同系統接駁，<br/>第一星期會同你確認。</p></div>
      <ol>{weeks.map(([title, detail], i) => <li key={title}><small>第 {i+1} 週</small><div><h3>{title}</h3><p>{detail}</p></div></li>)}</ol>
    </section>
    <section id="demo-booking-form">
      <div id="contact-form">
        <header><h2>用你嘅網站，<br/>試聽 Orai 點答</h2>
        <p>喺 WhatsApp 加上你嘅公司網址，再撳傳送。我哋收到訊息後會同你夾時間，或者安排語音試聽。</p></header>
        <div className="story-frame">
          <div id="demo-contact-options" className="story-form flex flex-col items-start gap-3">
            <a className="story-action" href={demoLink} target="_blank" rel="noopener noreferrer">用 WhatsApp 預約免費 Demo <span aria-hidden="true">↗</span></a>
            <a className="inline-flex min-h-11 items-center underline underline-offset-4" href={sampleLink} target="_blank" rel="noopener noreferrer">索取語音試聽</a>
            <a className="inline-flex min-h-11 items-center underline underline-offset-4" href={emailLink}>用電郵預約</a>
          </div>
        </div>
      </div>
    </section>
  </div>;
}
