/** 将 former_phone（逗号分隔，接口已脱敏）解析为列表 */
export function parseFormerPhones(formerPhone: string | null | undefined): string[] {
  if (!formerPhone?.trim()) return []
  return formerPhone
    .split(',')
    .map((phone) => phone.trim())
    .filter(Boolean)
}

/** 展示文案：曾用手机号：138****5678 / 139****1234 */
export function formatFormerPhonesLabel(formerPhone: string | null | undefined): string {
  const phones = parseFormerPhones(formerPhone)
  if (!phones.length) return ''
  return `曾用手机号：${phones.join(' / ')}`
}

/**
 * 本地手机号脱敏（接口通常已脱敏；兜底用）
 * 保留前 3 后 4，中间 ****
 */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone?.trim()) return ''
  const s = phone.trim()
  if (s.includes('****')) return s
  if (s.length <= 4) return '****'
  if (s.length <= 7) return `${s.slice(0, 1)}****${s.slice(-1)}`
  return `${s.slice(0, 3)}****${s.slice(-4)}`
}
