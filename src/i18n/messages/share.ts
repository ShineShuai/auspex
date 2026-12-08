// Messages for: share. Owner: shared. zh is typed against en: a missing or extra key fails the build.
const en = {
  shareTitle: 'Share',
  shareRules: 'Rules and module settings (default)',
  shareBirth: 'Rules and birth data',
  shareNote: 'Links with birth data can end up in browser history, chats and screenshots.',
  shareCopy: 'Copy link',
  shareCopied: 'Copied',
  shareFail: 'Could not copy; select the link manually.',
} as const;

const zh: Record<keyof typeof en, string> = {
  shareTitle: '分享',
  shareRules: '规则和模块设置（默认）',
  shareBirth: '规则和出生信息',
  shareNote: '含出生信息的链接可能留在浏览器历史、聊天记录和截图中。',
  shareCopy: '复制链接',
  shareCopied: '已复制',
  shareFail: '复制失败，请手动选择链接。',
};

export const share = { en, zh };
