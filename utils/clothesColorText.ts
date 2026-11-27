/** 服饰文本颜色常用词（与入库表单默认项一致，库内存中文） */
export const CLOTHES_COLOR_TEXT_DEFAULTS = [
  '白色',
  '黑色',
  '绀色',
  '赤色',
  '粉色',
  '水色',
  '紫色',
  '绿色',
  '黄色',
  '灰色',
  '棕色',
  '米色',
] as const

export function clothesColorTextDefaultOptions(): Array<{ value: string; label: string }> {
  return CLOTHES_COLOR_TEXT_DEFAULTS.map((label) => ({ value: label, label }))
}
