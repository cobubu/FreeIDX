import { useEffect, useState } from 'react';
import { avatarUrl } from '../lib/api';
import { GroupId } from '@freeidx/shared';
import { Icon } from './icons';
import { useT } from '../lib/i18n';

/** 五档圆形头像（§1.3：avatar-1..5 = 1.3/1.8/2.4/4.5/6 rem），无图降级用预设头像（/avatars/0..56.png 共 57 张，与后端白名单一致，按 uid 取模稳定分配） */
const LEVEL: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: '1.3rem',
  2: '1.8rem',
  3: '2.4rem',
  4: '4.5rem',
  5: '6rem',
};

/**
 * 预设头像集版本：整套图换过（2027-01 换成扁平矢量可爱动物）但 URL 形态没变，
 * 浏览器与边缘缓存会把旧图继续用下去，所以渲染时补一个版本参数；库里的 avatar_auto 仍存纯净路径
 * （后端白名单只认 `/avatars/N.png`）。
 */
const PRESET_VERSION = '2';

/** 预设头像地址补版本参数（自定义上传的 R2 地址不碰） */
export function presetAvatarSrc(src: string): string {
  const s = src.trim();
  if (!s.startsWith('/avatars/')) return s;
  return s.includes('?') ? s : `${s}?v=${PRESET_VERSION}`;
}

/** 预设头像张数（后端白名单 /avatars/0..56.png） */
const PRESET_COUNT = 57;

export function Avatar(props: {
  uid: number;
  avatar: number;
  username: string;
  size?: 1 | 2 | 3 | 4 | 5;
  /** 固定像素尺寸，覆盖档位（后台锁屏头像 `.lockscreen-image>img` 是 70px，不属于 avatar-1..5 任一档） */
  dim?: string;
  /** 圆角：默认圆形；lg = 10px 方角（主题“关于盘主”卡）；soft = 按比例的圆角方形（帖子列表头像） */
  radius?: 'full' | 'lg' | 'soft';
  /** 用户组 gid：仅 VIP（106）加金色渐变描边 + 右上角皇冠角标；缺省/普通组不下发，原样渲染 */
  gid?: number;
  /** 指定头像地址（通常是 avatar_auto 预设图）：有则优先，用于「用户挑过的预设头像」与楼层显示保持一致 */
  src?: string;
  className?: string;
}) {
  const { uid, avatar, username, size = 3, dim, radius = 'full', gid, className, src } = props;
  const vip = gid === GroupId.VIP;
  const t = useT();
  const round = radius === 'full' ? 'rounded-full' : radius === 'lg' ? 'rounded-[10px]' : 'rounded-[22%]';
  const boxSize = dim ?? LEVEL[size];
  const box = { width: boxSize, height: boxSize, fontSize: `calc(${boxSize} * .45)` };
  const url = avatarUrl(uid, avatar);
  /* 头像文件缺失时的降级：DB 里 avatar 时间戳 > 0 但 R2 对象不在（换过桶/清理过 avatar/ 前缀），
     avatarUrl 只会返回一个 404 直链，前台就是满屏破图。加载失败即回落到预设头像，
     与「avatar=0 走预设」同一口径，用户看到的是正常头像而不是碎图图标。 */
  /* 优先用调用方给的地址（avatar_auto）：没挑过的用户按 uid 取模落到同一张预设图，
     挑过的用户楼层头像必须是他挑的那张，否则「我在个人中心换过头像，帖子里还是旧的」 */
  const preset = String(src ?? '').trim() || `/avatars/${uid % PRESET_COUNT}.png`;
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [url]);
  /* 列表页一屏可有数十个头像：统一 lazy + async 解码，避免首屏下方头像与主内容抢带宽
     （视口内的 lazy 图片浏览器仍会立即加载，顶部栏头像不受影响）；宽高已由 style 给定，无布局抖动 */
  const img = (
    <img
      src={broken || !url ? presetAvatarSrc(preset) : url}
      onError={() => setBroken(true)}
      alt={username}
      loading="lazy"
      decoding="async"
      className={`${round} shrink-0 bg-line object-cover ${vip ? 'vip-avatar-ring' : ''} ${className ?? ''}`}
      style={box}
    />
  );
  if (!vip) return img;
  return (
    <span className="relative inline-block leading-none">
      {img}
      <Icon
        name="crown"
        title={t('vip_tag')}
        className="vip-avatar-crown absolute -right-1 -top-1 size-3.5 text-amber-500 drop-shadow"
      />
    </span>
  );
}
