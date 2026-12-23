// Messages for: export (JSON, text summary, print). Owner: Dev A. zh is typed against en.
const en = {
  exportTitle: 'Export',
  exportCopy: 'Copy as text',
  exportCopied: 'Copied.',
  exportFail: 'Copying failed: select the text yourself.',
  exportJson: 'Download JSON',
  exportPrint: 'Print or save as PDF',
  exportNote:
    'The JSON holds the input, the rules, the module settings, every result and the full calculation receipt, so that a result can be checked or reproduced elsewhere.',
  sumHead: 'auspex · conventions v{n} · Rules ID {id}',
  sumBirth: 'Birth: {when} · {tz} · {lon}°E{gender}',
  sumHourUnknown: 'hour unknown',
  sumRules: 'Rules: {solar}; the day changes at {rollover}',
  sumPillars: 'Pillars (year, month, day, hour): {list}',
  sumNayin: 'Nayin: {list}',
  sumDay: 'Day master: {stem} ({element})',
  sumStrength: 'Strength: {band} (score {score})',
  sumUseful: 'Useful elements: {useful} · to avoid: {avoid}',
  sumTiaohou: 'Seasonal need (调候): {needs}',
  sumNone: 'none',
  sumLuck: 'Luck: {dir}, first pillar from {date}: {list}',
} as const;

const zh: Record<keyof typeof en, string> = {
  exportTitle: '导出',
  exportCopy: '复制为文字',
  exportCopied: '已复制。',
  exportFail: '复制失败：请自行选中文字。',
  exportJson: '下载 JSON',
  exportPrint: '打印或存为 PDF',
  exportNote: 'JSON 含输入、规则、模块设置、全部结果和完整的计算回执，可在别处核对或复现。',
  sumHead: 'auspex · 约定 v{n} · 规则编号 {id}',
  sumBirth: '出生：{when} · {tz} · 东经 {lon}°{gender}',
  sumHourUnknown: '时辰未知',
  sumRules: '规则：{solar}；换日于 {rollover}',
  sumPillars: '四柱（年月日时）：{list}',
  sumNayin: '纳音：{list}',
  sumDay: '日主：{stem}（{element}）',
  sumStrength: '强弱：{band}（{score} 分）',
  sumUseful: '用神：{useful} · 忌：{avoid}',
  sumTiaohou: '调候：{needs}',
  sumNone: '无',
  sumLuck: '大运：{dir}，{date} 起运：{list}',
};

export const exporting = { en, zh };
