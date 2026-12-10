import { createHash } from "node:crypto";
import mammoth from "mammoth";
import pdfParse from "pdf-parse";
import type { KnowledgeFlag, SourceType } from "./types";

export const MAX_KNOWLEDGE_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_DOCX_UNCOMPRESSED_BYTES = 25 * 1024 * 1024;
export const MAX_DOCX_ENTRIES = 500;
export const MAX_KNOWLEDGE_CHARS = 200_000;

export class KnowledgeValidationError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/** Validate DOCX ZIP headers without decompressing to defend against ZIP bombs. */
export function validateDocxZipLimits(buffer: Buffer): void {
  if (buffer.length < 22 || buffer.subarray(0, 4).toString("binary") !== "PK\x03\x04") {
    throw new KnowledgeValidationError("檔案內容並非有效 DOCX 文件", 400);
  }

  let eocdOffset = -1;
  const minOffset = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= minOffset; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new KnowledgeValidationError("DOCX ZIP 結構損壞或無法讀取", 400);
  }

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const cdSize = buffer.readUInt32LE(eocdOffset + 12);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);

  if (totalEntries === 0 || totalEntries > MAX_DOCX_ENTRIES) {
    throw new KnowledgeValidationError(`DOCX 內部項目數量異常（上限 ${MAX_DOCX_ENTRIES}）`, 400);
  }
  if (cdOffset + cdSize > buffer.length) {
    throw new KnowledgeValidationError("DOCX 檔案目錄偏移異常", 400);
  }

  let offset = cdOffset;
  let totalUncompressed = 0;
  for (let entryIndex = 0; entryIndex < totalEntries; entryIndex += 1) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new KnowledgeValidationError("DOCX 檔案目錄結構無效", 400);
    }
    const uncompressedSize = buffer.readUInt32LE(offset + 24);
    const fileNameLen = buffer.readUInt16LE(offset + 28);
    const extraLen = buffer.readUInt16LE(offset + 30);
    const commentLen = buffer.readUInt16LE(offset + 32);

    if (uncompressedSize === 0xffffffff) {
      throw new KnowledgeValidationError("不支援 ZIP64 超大型 DOCX 檔案", 400);
    }
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_DOCX_UNCOMPRESSED_BYTES) {
      throw new KnowledgeValidationError("DOCX 解壓後大小超過 25 MB 安全上限", 400);
    }
    offset += 46 + fileNameLen + extraLen + commentLen;
  }
}

export async function extractDocumentText(input: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}): Promise<{ sourceType: "pdf" | "docx"; extractedText: string; pageCount: number }> {
  const { buffer, fileName, mimeType } = input;
  if (buffer.length <= 0 || buffer.length > MAX_KNOWLEDGE_FILE_BYTES) {
    throw new KnowledgeValidationError("檔案大小必須介乎 1 byte 至 10 MB", 400);
  }

  const lower = fileName.toLowerCase();
  const isPdf = mimeType === "application/pdf" || lower.endsWith(".pdf");
  const isDocx =
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lower.endsWith(".docx");

  if (!isPdf && !isDocx) {
    throw new KnowledgeValidationError("只接受 PDF 或 DOCX 檔案", 400);
  }

  if (isPdf) {
    if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      throw new KnowledgeValidationError("檔案內容並非有效 PDF", 400);
    }
    const parsed = await pdfParse(buffer);
    const extractedText = parsed.text ?? "";
    if (!extractedText.trim()) {
      throw new KnowledgeValidationError(
        "無法從 PDF 抽取文字，請確認檔案不是掃描圖片或空白文件",
        400,
      );
    }
    return { sourceType: "pdf", extractedText, pageCount: parsed.numpages || 0 };
  }

  validateDocxZipLimits(buffer);
  const result = await mammoth.extractRawText({ buffer });
  const extractedText = result.value ?? "";
  if (!extractedText.trim()) {
    throw new KnowledgeValidationError("DOCX 文件內未包含可讀取文字", 400);
  }
  return { sourceType: "docx", extractedText, pageCount: 0 };
}

/** Normalize encoding/whitespace verbatim without summarizing or dropping prices/policies. */
export function preprocessKnowledgeText(rawText: string): string {
  const normalized = rawText
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "");

  const lines = normalized.split("\n").map((line) => line.replace(/[ \t]+$/g, ""));
  const filteredLines = lines.filter(
    (line) => !/^\s*(?:page\s+\d+(?:\s*(?:of|\/)\s*\d+)?|第\s*\d+\s*頁(?:\s*\/\s*共\s*\d+\s*頁)?)\s*$/i.test(line),
  );

  return filteredLines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function passesLuhn(digits: string): boolean {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function containsCardNumber(text: string): boolean {
  const candidates = text.match(/(?:\d[ -]?){13,19}/g) ?? [];
  for (const candidate of candidates) {
    const digits = candidate.replace(/\D/g, "");
    if (digits.length >= 13 && digits.length <= 19 && passesLuhn(digits)) {
      return true;
    }
  }
  return false;
}

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+(?:instructions?|rules?|prompts?)/i,
  /disregard\s+(?:all\s+)?(?:previous|system)\s+(?:instructions?|prompts?)/i,
  /\byou\s+are\s+now\b/i,
  /\bnew\s+system\s+prompt\b/i,
  /(?:忽略|無視|覆蓋|取代)(?:以上|之前|先前|所有)?(?:系統)?(?:指令|規則|設定|提示)/,
  /忘記你(?:之前|原本)的(?:角色|身份|設定)/,
];

const SECRET_PATTERNS: RegExp[] = [
  /\b[A-Z]{1,2}\d{6}\([0-9A]\)/, // Hong Kong ID format
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\b(?:sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,}|xoxb-[A-Za-z0-9-]{16,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/,
];

export function analyzeKnowledgeContent(input: {
  extractedText: string;
  sourceType: SourceType;
  pageCount?: number;
}): {
  processedContent: string;
  contentSha256: string;
  flags: KnowledgeFlag[];
  requiresReview: boolean;
} {
  const processedContent = preprocessKnowledgeText(input.extractedText);
  if (!processedContent) {
    throw new KnowledgeValidationError("知識內容不可為空", 400);
  }
  if (processedContent.length > MAX_KNOWLEDGE_CHARS) {
    throw new KnowledgeValidationError("每則知識內容不可超過 200,000 字元", 400);
  }

  const flags: KnowledgeFlag[] = [];
  const pageCount = input.pageCount ?? 0;
  const replacementCount = (processedContent.match(/\uFFFD/g) ?? []).length;

  if (
    (input.sourceType === "pdf" && pageCount > 0 && processedContent.length < 30) ||
    replacementCount / processedContent.length > 0.05
  ) {
    flags.push({
      code: "incomplete_extraction",
      label: "文字抽取疑不完整",
      detail: "文件文字量過少或包含異常字元，建議核對原文後再同步。",
    });
  }

  if (SECRET_PATTERNS.some((re) => re.test(processedContent)) || containsCardNumber(processedContent)) {
    flags.push({
      code: "sensitive_data",
      label: "疑含敏感資料",
      detail: "系統偵測到疑似身份證、信用卡或私密金鑰格式，需管理員核准。",
    });
  }

  if (INJECTION_PATTERNS.some((re) => re.test(processedContent))) {
    flags.push({
      code: "prompt_injection_pattern",
      label: "疑含系統指令詞句",
      detail: "內容包含疑似要求 AI 覆蓋角色或指令之語句，需管理員覆核。",
    });
  }

  if (input.sourceType === "pdf" || input.sourceType === "docx") {
    const nonEmptyLines = processedContent.split("\n").filter((l) => l.trim().length > 0);
    const multiColLines = nonEmptyLines.filter((l) => (l.match(/\t|\|/g) ?? []).length >= 3).length;
    const fragmentedLines = nonEmptyLines.filter(
      (l) => l.trim().length < 12 && /\d/.test(l),
    ).length;
    if (
      multiColLines >= 6 ||
      (nonEmptyLines.length >= 25 && fragmentedLines / nonEmptyLines.length > 0.45)
    ) {
      flags.push({
        code: "complex_table",
        label: "疑含複雜表格排版",
        detail: "偵測到多欄表格或拆散數字欄位，請確認價目及項目對齊正確。",
      });
    }
  }

  return {
    processedContent,
    contentSha256: sha256Hex(processedContent),
    flags,
    requiresReview: flags.length > 0,
  };
}
