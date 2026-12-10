import { useEffect, useRef } from "react";

const turns = [
  ["客人", "想訂枱，", "for two."],
  ["Orai", "Sure. ", "What time?"],
  ["客人", "今晚七点", "可以吗？"],
  ["Orai", "可以，", "七點見。"],
];

function Dialogue() {
  return <div className="dialogue-loop">
    {turns.map(([speaker, start, end], i) =>
      <div key={start} className="turn" style={{animationDelay: `${i * 3 - 12}s`}}>
        <span>{speaker}</span>
        <div>{start}{Array.from(end, (char,j) =>
          <b key={j} style={{animationDelay:`${i * 3 - 12 + j * .034}s`}}>{char}</b>
        )}</div>
        <div className="turn-track">{turns.map((_,n) => <i key={n} data-active={n===i}/>)}</div>
      </div>)}
  </div>;
}

function Routing() {
  return <svg viewBox="0 0 600 320" className="route-art" fill="none">
    <path className="wire" d="M112 160H213"/>
    <path className="pulse incoming" pathLength="100" d="M112 160H213"/>
    {[84,236].map((y,i)=>{
      const path = `M287 160H330C390 160 364 ${y} 419 ${y}H427`;
      return <g key={y} className={i ? "route-second" : ""}>
        <path className="wire" d={path}/>
        <path className="pulse outgoing" pathLength="100" d={path}/>
        <g className="destination">
          <circle cx="450" cy={y} r="22"/>
          <path transform={`translate(450 ${y})`} d={i ? "M-10 10Q-9 -2 0 1Q9 -2 10 10M0 -12a5 5 0 1 0 .01 0" : "M-10 0l7 7 13-14"}/>
          <text x="486" y={y+7}>{i ? "真人跟進" : "核實回覆"}</text>
        </g>
      </g>;
    })}
    <g><circle cx="86" cy="160" r="25"/><path d="M75 151h22v15H84l-6 5v-5h-3z"/></g>
    <text x="86" y="225" textAnchor="middle">客人查詢</text>
    <g className="lookup"><circle cx="250" cy="160" r="36"/>
      <path d="m232 154 18-9 18 9-18 9z m0 7 18 9 18-9 m-36 7 18 9 18-9"/>
    </g>
    <text x="250" y="225" textAnchor="middle">企業資料</text>
  </svg>;
}

export function FeatureArt({language=false}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) =>
      el.classList.toggle("playing", entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return <div ref={root} className="feature-art" aria-hidden="true">
    {language ? <Dialogue/> : <Routing/>}
  </div>;
}
