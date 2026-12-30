import { globals } from "../configs/globals.js";

// =====================
// 自包含弹幕链接
// =====================
// 旧格式 comment/{episodeId} 依赖内存映射（episodeId -> 源站 url/title），
// Serverless 冷启动后映射清零，链接直接 404 或映射漂移串集。
// 自包含格式把取弹幕所需的最小信息（源站 url、集标题、剧名）编码进链接本身：
//   comment/s1.<base64url(JSON)>.<base64url(HMAC-SHA256 签名)>
// 签名密钥来自环境变量 COMMENT_LINK_SECRET，未配置时用 TOKEN 派生，
// 仓库公开代码里不硬编码任何密钥；无密钥者无法伪造链接刷任意弹幕。

const LINK_PREFIX = "s1.";
const SIGN_CONTEXT = "danmu-comment-link-v1:";

function getLinkSecret() {
  const secret = globals.commentLinkSecret || globals.token || "";
  return String(secret);
}

function bytesToBase64Url(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(text) {
  const normalized = String(text).replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function signPayload(payloadB64) {
  const keyMaterial = new TextEncoder().encode(SIGN_CONTEXT + getLinkSecret());
  const key = await crypto.subtle.importKey(
    "raw", keyMaterial, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC", key, new TextEncoder().encode(payloadB64)
  );
  return bytesToBase64Url(new Uint8Array(signature));
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function isSelfContainedCommentId(value) {
  return typeof value === "string" && value.startsWith(LINK_PREFIX);
}

/**
 * 生成自包含弹幕链接的 comment 段。
 * @param {{url: string, title?: string, animeTitle?: string}} payload
 * @returns {Promise<string|null>} 形如 s1.xxx.yyy，url 为空时返回 null
 */
export async function encodeCommentLink({ url, title = "", animeTitle = "" } = {}) {
  if (!url) return null;
  const payload = { v: 1, u: String(url), t: String(title || ""), a: String(animeTitle || "") };
  const payloadB64 = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await signPayload(payloadB64);
  return `${LINK_PREFIX}${payloadB64}.${signature}`;
}

/**
 * 校验并解码自包含弹幕链接。
 * @param {string} value comment 路径段
 * @returns {Promise<{url: string, title: string, animeTitle: string}|null>} 签名不符或格式错误返回 null
 */
export async function decodeCommentLink(value) {
  if (!isSelfContainedCommentId(value)) return null;
  const rest = value.slice(LINK_PREFIX.length);
  const dotIndex = rest.lastIndexOf(".");
  if (dotIndex <= 0) return null;
  const payloadB64 = rest.slice(0, dotIndex);
  const signature = rest.slice(dotIndex + 1);
  if (!payloadB64 || !signature) return null;

  const expected = await signPayload(payloadB64);
  if (!timingSafeEqual(signature, expected)) return null;

  try {
    const payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(payloadB64)));
    if (!payload || payload.v !== 1 || !payload.u) return null;
    return {
      url: String(payload.u),
      title: String(payload.t || ""),
      animeTitle: String(payload.a || "")
    };
  } catch {
    return null;
  }
}
