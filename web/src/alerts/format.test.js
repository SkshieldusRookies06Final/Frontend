import { describe, expect, it } from 'vitest'
import { formatKst, formatProbability } from './format.js'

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
