import type { Metadata } from "next";
import { RedirectHome } from "@/components/voicepilot/RedirectHome";

export const metadata: Metadata = {
  title: "收費方案｜Orai Service 企業級 AI 客服",
  description:
    "Orai Service 透明託管式 AI 客服月費方案：Starter HK$1,680/月（廣東話／網站 AI）、Growth HK$2,880/月（雙語任選／網站 + WhatsApp 或電話）、Business HK$5,880/月（三語全渠道）。品牌推出優惠適用於首次合約期，最低 3 個月，一次性部署費 HK$3,500 起。",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "zh_HK",
    siteName: "Orai Service",
    url: "/pricing",
    title: "為不同規模的企業而設｜Orai Service 收費方案",
    description:
      "專屬 AI 客服，透明收費，靈活擴展。品牌推出優惠月費由 HK$1,680 起，一次性部署費 HK$3,500 起。",
  },
};

export default function PricingPage() {
  return <RedirectHome hash="pricing" />;
}
