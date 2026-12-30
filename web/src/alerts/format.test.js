import { describe, expect, it } from 'vitest'
import {
  formatAgo,
  formatKst,
  formatProbability,
  formatRule,
  formatTarget,
  hasBlankGroupValue,
  isPastRetention,
  probabilityTier,
} from './format.js'

describe('formatKst', () => {
  it('UTC를 한국 시각으로 바꾼다', () => {
    expect(formatKst('2026-12-21T06:12:48Z')).toBe('12-21 15:12:48')
  })
  it('한국 날짜가 넘어가는 시각도 맞춘다', () => {
    expect(formatKst('2026-12-31T15:00:00Z')).toBe('01-01 00:00:00')
  })
})

describe('formatProbability', () => {
  it('백분율 정수로 보인다', () => {
    expect(formatProbability(0.874)).toBe('87%')
    expect(formatProbability(0)).toBe('0%')
    expect(formatProbability(1)).toBe('100%')
  })
  it('비어 있으면 "-"다', () => {
    expect(formatProbability(null)).toBe('-')
    expect(formatProbability(undefined)).toBe('-')
  })
})

describe('목록 행의 표시', () => {
  it('정탐 확률을 80% · 50%에서 색 단계로 나눈다', () => {
    expect([0.8, 0.79, 0.5, 0.49, 0, null].map(probabilityTier)).toEqual(['hi', 'mid', 'mid', 'lo', 'lo', 'none'])
  })
  it('지난 시간을 분 · 시간으로 보인다', () => {
    const at = '2026-12-21T06:00:00Z'
    const after = (min) => formatAgo(at, Date.parse(at) + min * 60000)
    expect([after(-1), after(0), after(1), after(59), after(60), after(150)]).toEqual(['방금', '방금', '1분 전', '59분 전', '1시간 전', '2시간 전'])
  })
  it('규칙 번호와 이름을 같이 보이고, 이름이 번호와 같으면 한 번만 보인다', () => {
    expect(formatRule({ rule_id: 'R-002', rule_name: '루트 계정 사용' })).toBe('R-002 루트 계정 사용')
    expect(formatRule({ rule_id: 'R-002', rule_name: 'R-002' })).toBe('R-002')
  })
  it('대상은 그룹 키 값이고 없으면 "-"다', () => {
    expect(formatTarget({ source_ip: '203.0.113.41' })).toBe('203.0.113.41')
    expect(formatTarget(null)).toBe('-')
  })
})

describe('isPastRetention', () => {
  const now = new Date('2026-12-12T03:00:00Z') // 한국 12-12
  it('한국 날짜로 7일 전까지는 남아 있다', () => {
    expect(isPastRetention('2026-12-04T15:00:00Z', now)).toBe(false) // 한국 12-05 00:00
  })
  it('그 앞 날짜면 지났다', () => {
    expect(isPastRetention('2026-12-04T14:59:59Z', now)).toBe(true) // 한국 12-04
  })
})

describe('hasBlankGroupValue', () => {
  it.each([null, '', '  '])('빈 값 %j', (v) => {
    expect(hasBlankGroupValue({ src_ip: v })).toBe(true)
  })
  it('값이 있으면 비지 않았다', () => {
    expect(hasBlankGroupValue({ src_ip: '203.0.113.7' })).toBe(false)
  })
})
