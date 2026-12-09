import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { validatePhoneInput, validateWebsiteUrlInput } from "@/lib/embed/orai-client-tools";
import { isSameOriginMutation } from "@/lib/platform/supabase-auth";

const VALID_PLANS = new Set(["starter", "growth", "business", "custom"]);

type ConsultationPayload = {
  selectedPlan?: unknown;
  initialContractMonths?: unknown;
  companyName?: unknown;
  contactPerson?: unknown;
  contactPhone?: unknown;
  websiteUrl?: unknown;
  requestVoiceSample?: unknown;
  notes?: unknown;
};

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

async function saveConsultationLocally(record: Record<string, unknown>): Promise<void> {
  const filePath = path.join(process.cwd(), "data", "consultation-leads.json");
  await mkdir(path.dirname(filePath), { recursive: true });
  let existing: Record<string, unknown>[] = [];
  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) existing = parsed;
  } catch {
    existing = [];
  }
  existing.unshift(record);
  await writeFile(filePath, JSON.stringify(existing.slice(0, 500), null, 2), "utf8");
}

export async function POST(request: Request) {
  if (request.headers.get("origin") && !isSameOriginMutation(request)) {
    return Response.json({ error: "Cross-origin submission rejected" }, { status: 403 });
  }

  let body: ConsultationPayload;
  try {
    body = (await request.json()) as ConsultationPayload;
  } catch {
    return Response.json({ error: "請求格式不正確。" }, { status: 400 });
  }

  const companyName = cleanText(body.companyName, 200);
  const contactPerson = cleanText(body.contactPerson, 120);
  const rawPhone = cleanText(body.contactPhone, 64);
  const rawWebsite = cleanText(body.websiteUrl, 500);
  const notes = cleanText(body.notes, 2000);
  const rawPlan = cleanText(body.selectedPlan, 32).toLowerCase();
  const selectedPlan = rawPlan && VALID_PLANS.has(rawPlan) ? rawPlan : null;

  if (rawPlan && !selectedPlan) {
    return Response.json({ error: "所選方案無效。" }, { status: 400 });
  }
  if (!companyName) {
    return Response.json({ error: "請填寫公司或品牌名稱。" }, { status: 400 });
  }
  if (!contactPerson) {
    return Response.json({ error: "請填寫聯絡人姓名。" }, { status: 400 });
  }

  const phoneCheck = validatePhoneInput(rawPhone);
  if (!phoneCheck.valid) {
    return Response.json({ error: phoneCheck.error || "聯絡電話格式不正確。" }, { status: 400 });
  }

  const websiteCheck = validateWebsiteUrlInput(rawWebsite);
  if (!websiteCheck.valid) {
    return Response.json({ error: websiteCheck.error || "網站網址格式不正確。" }, { status: 400 });
  }

  const rawMonths = Number(body.initialContractMonths ?? 3);
  const initialContractMonths =
    Number.isFinite(rawMonths) && rawMonths >= 1 && rawMonths <= 36 ? Math.round(rawMonths) : 3;

  const record = {
    id: randomUUID(),
    selected_plan: selectedPlan,
    initial_contract_months: initialContractMonths,
    company_name: companyName,
    contact_person: contactPerson,
    contact_phone: phoneCheck.normalized,
    website_url: websiteCheck.normalized,
    request_voice_sample: Boolean(body.requestVoiceSample),
    notes,
    source: "website_pricing_form",
    status: "new",
    created_at: new Date().toISOString(),
  };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (url && key) {
    const sb = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await sb
      .from("consultation_leads")
      .insert(record)
      .select("id, selected_plan, initial_contract_months, created_at")
      .single();

    if (error) {
      return Response.json(
        { error: "暫時未能儲存諮詢預約，請改用 WhatsApp 或電郵直接聯絡我們。" },
        { status: 503 },
      );
    }

    return Response.json({ ok: true, id: data.id, selectedPlan: data.selected_plan }, { status: 201 });
  }

  if (process.env.NODE_ENV === "production") {
    return Response.json({ error: "諮詢服務暫時不可用。" }, { status: 503 });
  }

  await saveConsultationLocally(record);
  return Response.json({ ok: true, id: record.id, selectedPlan: record.selected_plan }, { status: 201 });
}
