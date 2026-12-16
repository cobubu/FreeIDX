/**
 * 匿名发帖（idx_anon_post 插件）：匿名身份工具与对外脱敏唯一口径。
 *
 * 不变量：
 *  - 真实 uid 始终保留在 bbs_thread.uid / bbs_post.uid（权限、积分、倒排、通知、删除都走真实身份），
 *    匿名只发生在「对外展示」层：uid→0、username→anon_name、avatar→随机预设头像，并带 anonymous 标记；
 *  - 所有公开读路径必须经 publicAuthor / anonNameOf / anonAvatarOf 脱敏，不得直接下发真实
 *    username/avatar/uv/avatar_auto；
 *  - 匿名关系写入后永久有效：插件日后停用也不回退（已发布的匿名帖继续匿名）。
 */
import { t0 } from './i18n';

/** 站内预设头像张数（apps/web/public/avatars/0..56.png，与 my/routes 的预设白名单一致） */
export const ANON_AVATAR_PRESET_COUNT = 57;
/** 匿名展示名长度上限（按 Unicode 码点计） */
export const ANON_NAME_MAX = 20;

export interface AnonFields {
  anonymous?: number | string | null;
  anon_name?: string | null;
  anon_avatar?: string | null;
}

/** 行是否匿名（D1 返回 1/0；测试替身缺列时按未匿名处理） */
export function isAnonymous(r: AnonFields | null | undefined): boolean {
  return Number(r?.anonymous ?? 0) === 1;
}

/** 读取匿名随机头像路径（仅接受站内预设头像白名单形态，其余回落空串） */
export function anonAvatarOf(r: AnonFields | null | undefined): string {
  const p = String(r?.anon_avatar ?? '');
  return /^\/avatars\/(?:[0-9]|[1-4][0-9]|5[0-6])\.png$/.test(p) ? p : '';
}

/** 读取匿名展示名（空值兜底为请求语言的默认匿名名） */
export function anonNameOf(r: AnonFields | null | undefined): string {
  const s = String(r?.anon_name ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  return s || t0('anon.defaultName');
}

/**
 * 匿名昵称归一：去控制字符、折叠空白、去首尾空；空串回落 fallback（插件默认名 → 内置默认名）；
 * 超过 ANON_NAME_MAX 码点返回 null（调用方抛 VALIDATION_ERROR）。
 */
export function normalizeAnonName(raw: unknown, fallback: string): string | null {
  const s = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const fb =
    String(fallback ?? '')
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .replace(/\s+/g, ' ')
      .trim() || t0('anon.defaultName');
  if (!s) return [...fb].slice(0, ANON_NAME_MAX).join('');
  if ([...s].length > ANON_NAME_MAX) return null;
  return s;
}

/** 随机挑选一张站内预设头像（/avatars/0..56.png）：每次匿名发帖随机生成并随帖保存 */
export function pickAnonAvatar(): string {
  const arr = new Uint32Array(1);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') crypto.getRandomValues(arr);
  else arr[0] = Math.floor(Math.random() * 0xffffffff);
  return `/avatars/${(arr[0] ?? 0) % ANON_AVATAR_PRESET_COUNT}.png`;
}

export interface PublicAuthor {
  uid: number;
  username: string;
  avatar: number;
  anonymous?: true;
  avatar_auto?: string;
}

/**
 * 对外展示的作者身份：匿名行返回脱敏身份（uid=0 / 匿名展示名 / 随机预设头像 + anonymous 标记），
 * 非匿名行原样返回真实作者字段。
 */
export function publicAuthor(
  row: AnonFields | null | undefined,
  real: { uid: number; username: string; avatar: number },
): PublicAuthor {
  if (!isAnonymous(row)) return real;
  const avatarAuto = anonAvatarOf(row);
  return {
    uid: 0,
    username: anonNameOf(row),
    avatar: 0,
    anonymous: true,
    ...(avatarAuto ? { avatar_auto: avatarAuto } : {}),
  };
}
