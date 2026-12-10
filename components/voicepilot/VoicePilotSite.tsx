"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { VOICEPILOT_MARKUP } from "@/components/voicepilot/markup";
import { bootSiteMotion } from "@/components/voicepilot/site-motion";
import { VOICEPILOT_SCRIPT } from "@/components/voicepilot/site-script";
import { HomeOpening } from "@/components/voicepilot/HomeOpening";
import { HomeExamples } from "@/components/voicepilot/HomeExamples";
import "./home.css";
import { HomeLower } from "./HomeLower";
import { PricingSection } from "./PricingSection";

// Keep the existing marketing routes alongside the React homepage.
const homeStart = VOICEPILOT_MARKUP.indexOf('<div id="page-home"');
const advantagesStart = VOICEPILOT_MARKUP.indexOf('<div id="page-advantages"');
const pricingStart = VOICEPILOT_MARKUP.indexOf('<div id="page-pricing"');
const aboutStart = VOICEPILOT_MARKUP.indexOf('<div id="page-about"');
const siteHeader = VOICEPILOT_MARKUP.slice(0, homeStart)
  .replace('<header class="', '<header class="orai-site-header ')
  .replace('cursor-pointer text-left">', 'cursor-pointer text-left orai-site-brand"><img class="orai-site-logo" src="/orai-logo.png" width="559" height="270" alt="Orai Service">');
// The new homepage has its own service overview. Keep the full standards grid
// available on About, immediately after the company introduction.
const pillarsHeading = VOICEPILOT_MARKUP.indexOf("OUR CORE PILLARS");
const pillarsStart = VOICEPILOT_MARKUP.lastIndexOf("<section ", pillarsHeading);
const metricsStart = VOICEPILOT_MARKUP.indexOf("<!-- 關鍵公司數據里程碑", pillarsHeading);
const pillars = VOICEPILOT_MARKUP.slice(pillarsStart, metricsStart)
  .replace("<section ", '<section id="service-standards" ') + "</div></section>";
const advantagesPage = VOICEPILOT_MARKUP.slice(advantagesStart, pricingStart);
const aboutAndFooter = VOICEPILOT_MARKUP.slice(aboutStart)
  .replace('<footer class="', pillars + '</div><footer class="orai-site-footer ')
  .replace('<span>Orai service</span>\n        <span class="text-slate-300">|</span>', '<a href="/" aria-label="Orai Service 首頁" class="inline-flex items-center transition-opacity hover:opacity-85"><img width="559" height="270" class="h-7 w-auto object-contain -mt-0.5" src="/orai-logo.png" alt="Orai Service"></a>');

declare global {
  interface Window {
    navigateToPage?: (pageId: string, options?: unknown) => void;
    initVoicePilotSite?: () => void;
    lucide?: { createIcons: () => void };
    __voicePilotBooted?: boolean;
    gsap?: typeof gsap;
  }
}

function openRequestedPage(): void {
  const params = new URLSearchParams(window.location.search);
  const page = params.get("page");
  const section = params.get("section");
  if (!page || typeof window.navigateToPage !== "function") return;
  window.navigateToPage(page, section ? { sectionId: section } : undefined);
}

export function VoicePilotSite() {
  useEffect(() => {
    window.gsap = gsap;
    if (!window.__voicePilotBooted) {
      const script = document.createElement("script");
      script.dataset.voicepilot = "site";
      script.text = VOICEPILOT_SCRIPT;
      document.body.appendChild(script);
      window.__voicePilotBooted = true;
      bootSiteMotion(gsap);
    } else {
      window.initVoicePilotSite?.();
      bootSiteMotion(gsap);
    }
    openRequestedPage();

    let cancelled = false;
    const paintIcons = () => {
      if (!cancelled) window.lucide?.createIcons();
    };
    const existing = document.querySelector<HTMLScriptElement>('script[data-lucide-cdn="true"]');
    if (window.lucide) {
      paintIcons();
    } else if (!existing) {
      const lucide = document.createElement("script");
      lucide.src = "https://unpkg.com/lucide@latest";
      lucide.async = true;
      lucide.dataset.lucideCdn = "true";
      lucide.onload = () => {
        paintIcons();
        window.initVoicePilotSite?.();
        openRequestedPage();
      };
      document.body.appendChild(lucide);
    } else {
      existing.addEventListener("load", paintIcons);
    }

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="orai-site bg-white text-[#09090B] antialiased selection:bg-[#09090B]/10 selection:text-[#09090B]">
      <div className="contents" dangerouslySetInnerHTML={{ __html: siteHeader }} />
      <main id="page-home" className="page-view-active">
        <div className="orai-home-front">
          <HomeOpening />
          <HomeExamples />
        </div>
        <HomeLower />
      </main>
      <div className="contents" dangerouslySetInnerHTML={{ __html: advantagesPage }} />
      <div id="page-pricing" className="page-view-hidden">
        <PricingSection />
      </div>
      <div className="contents" dangerouslySetInnerHTML={{ __html: aboutAndFooter }} />
    </div>
  );
}
