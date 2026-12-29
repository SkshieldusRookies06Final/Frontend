import { describe, expect, it } from 'vitest'
import { insertAlert } from './insertAlert.js'

const ALL = { statuses: ['NEW', 'ACK'], priorities: ['P1', 'P2', 'P3'], sources: ['cloudtrail', 'aws_waf', 'web'] }
const a = (id, priority, minute, status = 'NEW') =>
  ({ id, priority, status, source_type: 'aws_waf', occurred_at: `2026-12-22T10:${String(minute).padStart(2, '0')}:00Z` })
const ids = (page) => page.items.map((x) => x.id)

describe('새 알림 넣기', () => {
  it('위험 등급 → 발생 시각 늦은 순의 자리에 넣고 total을 1 늘린다', () => {
    const page = { items: [a(1, 'P1', 5), a(2, 'P1', 1), a(3, 'P2', 9)], total: 3 }
    const r = insertAlert(page, a(4, 'P1', 3), ALL)
    expect(r.inserted).toBe(true)
    expect(ids(r.page)).toEqual([1, 4, 2, 3])
    expect(r.page.total).toBe(4)
  })

  it('지금 거르기에 맞지 않으면 넣지 않는다', () => {
    const page = { items: [], total: 0 }
    expect(insertAlert(page, a(1, 'P3', 0), { ...ALL, priorities: ['P1'] }).inserted).toBe(false)
    expect(insertAlert(page, a(1, 'P1', 0), { ...ALL, statuses: ['CLOSED'] }).inserted).toBe(false)
    expect(insertAlert(page, a(1, 'P1', 0), { ...ALL, sources: ['web'] }).inserted).toBe(false)
    expect(insertAlert(page, a(1, 'P1', 0), { ...ALL, sources: ['aws_waf'] }).inserted).toBe(true)
  })

  it('같은 id가 이미 있으면 넣지 않는다', () => {
    const page = { items: [a(1, 'P1', 0)], total: 1 }
    const r = insertAlert(page, a(1, 'P1', 0), ALL)
    expect(r.inserted).toBe(false)
    expect(r.page).toBe(page)
  })

  it('넣은 뒤 100건을 넘으면 맨 뒤를 뺀다', () => {
    const items = Array.from({ length: 100 }, (_, i) => a(i + 1, 'P2', 0))
    const r = insertAlert({ items, total: 100 }, a(999, 'P1', 0), ALL)
    expect(r.page.items).toHaveLength(100)
    expect(r.page.items[0].id).toBe(999)
    expect(r.page.total).toBe(101)
  })

  it('목록이 아직 없으면(불러오는 중) 그대로 둔다', () => {
    expect(insertAlert(null, a(1, 'P1', 0), ALL).page).toBeNull()
  })
})
