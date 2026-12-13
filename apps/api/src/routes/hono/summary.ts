import { Hono } from 'hono'
import { Variables } from '../../app.js'
import { makeError } from '../../lib/error-codes.js'
import { fetchRulesCompat } from '../../lib/rule-compat.js'
import { getWeekKey, weekKeyToRange } from '../../lib/week-key.js'

function parseDaysOfWeek(days?: string | null): number[] | null {
  if (!days) return null
  try {
    const parsed = JSON.parse(days)
    return Array.isArray(parsed)
      ? parsed.filter((value) => Number.isInteger(value) && value >= 0 && value <= 6)
      : null
  } catch {
    return null
  }
}

export function summaryRoutes(app: Hono<{ Variables: Variables }>) {
  app.get('/couples/:couple_id/home', async (c) => {
    const userId = c.get('userId')
    const prisma = c.get('prisma')
    const coupleId = c.req.param('couple_id')

    const membership = await prisma.membership.findFirst({
      where: { coupleId, userId, leftAt: null },
      select: { displayName: true },
    })
    if (!membership) return c.json(makeError('FORBIDDEN'), 403)

    const weekKey = getWeekKey()
    const { start, end } = weekKeyToRange(weekKey)

    const partnerMembership = await prisma.membership.findFirst({
      where: { coupleId, leftAt: null, userId: { not: userId } },
      select: { userId: true, displayName: true },
    })
    const partnerId = partnerMembership?.userId

    const [balances, pendingEvents, openRepairs, rules, approvedEvents] = await Promise.all([
      prisma.pointLedger.groupBy({
        by: ['userId', 'pointKind'],
        where: {
          coupleId, weekKey,
          userId: { in: partnerId ? [userId, partnerId] : [userId] },
          pointKind: { in: ['thank_you', 'nobishiro'] },
        },
        _sum: { points: true },
      }),
      prisma.ruleEvent.count({ where: { coupleId, status: 'pending' } }),
      prisma.repairAction.count({ where: { coupleId, status: 'open' } }),
      fetchRulesCompat(prisma, coupleId),
      prisma.ruleEvent.groupBy({
        by: ['ruleId'],
        where: { coupleId, status: 'approved', createdAt: { gte: start, lte: end } },
        _count: { _all: true },
      }),
    ])

    const points = (id: string | undefined, kind: string) =>
      balances.find(row => row.userId === id && row.pointKind === kind)?._sum.points ?? 0
    const approvedCountByRule = new Map(approvedEvents.map(row => [row.ruleId, row._count._all]))

    return c.json({
      week_key: weekKey,
      my_name: membership.displayName ?? 'わたし',
      partner_name: partnerMembership?.displayName ?? 'パートナー',
      my_thank_you: points(userId, 'thank_you'),
      my_nobishiro: points(userId, 'nobishiro'),
      partner_thank_you: points(partnerId, 'thank_you'),
      partner_nobishiro: points(partnerId, 'nobishiro'),
      pending_events: pendingEvents,
      open_repairs: openRepairs,
      rules: rules.map(r => ({
        rule_id: r.id,
        title: r.title,
        mode: r.mode,
        category: r.category ?? null,
        start_date: r.startDate ? r.startDate.toISOString().slice(0, 10) : null,
        recurrence_type: r.recurrenceType ?? null,
        recurrence_interval: r.recurrenceInterval ?? 1,
        days_of_week: parseDaysOfWeek(r.daysOfWeek),
        day_of_month: r.dayOfMonth ?? null,
        time_of_day: r.timeOfDay ?? null,
        count: approvedCountByRule.get(r.id) ?? 0,
        point_value: r.pointValue,
        thank_you_threshold: r.thankYouThreshold,
        nobishiro_threshold: r.nobishiroThreshold,
      })),
    })
  })

  app.get('/couples/:couple_id/weekly-summary', async (c) => {
    const userId = c.get('userId')
    const prisma = c.get('prisma')
    const coupleId = c.req.param('couple_id')
    const week = c.req.query('week')

    const membership = await prisma.membership.findFirst({
      where: { coupleId, userId, leftAt: null },
      select: { userId: true },
    })
    if (!membership) return c.json(makeError('FORBIDDEN'), 403)

    const weekKey = week ?? getWeekKey()
    const { start, end } = weekKeyToRange(weekKey)

    const [points, rules, repairs, events] = await Promise.all([
      prisma.pointLedger.groupBy({
        by: ['pointKind'],
        where: { coupleId, weekKey, pointKind: { in: ['thank_you', 'nobishiro'] } },
        _sum: { points: true },
      }),
      fetchRulesCompat(prisma, coupleId, { includeArchived: true }),
      prisma.repairAction.groupBy({
        by: ['status'],
        where: { coupleId, createdAt: { gte: start, lte: end } },
        _count: { _all: true },
      }),
      prisma.ruleEvent.groupBy({
        by: ['ruleId', 'status', 'reporterUserId'],
        where: {
          coupleId, createdAt: { gte: start, lte: end },
          status: { in: ['approved', 'rejected', 'expired'] },
        },
        _count: { _all: true },
      }),
    ])

    const eventsByRule = new Map<string, { approved: number; rejected: number; expired: number }>()
    const reporters = new Set<string>()
    let approvedCount = 0
    let settledCount = 0
    for (const event of events) {
      const { status, ruleId } = event
      if (status !== 'approved' && status !== 'rejected' && status !== 'expired') continue
      const count = event._count._all
      settledCount += count
      if (status === 'approved') {
        approvedCount += count
        reporters.add(event.reporterUserId)
      }
      const bucket = eventsByRule.get(ruleId) ?? { approved: 0, rejected: 0, expired: 0 }
      bucket[status] += count
      eventsByRule.set(ruleId, bucket)
    }
    const totalRepairs = repairs.reduce((total, row) => total + row._count._all, 0)
    const completedRepairs = repairs.find(row => row.status === 'completed')?._count._all ?? 0
    const biasAlert = approvedCount >= 3 && reporters.size === 1

    return c.json({
      week_key: weekKey,
      thank_you_total: points.find(row => row.pointKind === 'thank_you')?._sum.points ?? 0,
      nobishiro_total: points.find(row => row.pointKind === 'nobishiro')?._sum.points ?? 0,
      approval_rate: settledCount > 0 ? approvedCount / settledCount : 0,
      repair_completion_rate: totalRepairs > 0 ? completedRepairs / totalRepairs : 0,
      bias_alert: biasAlert,
      by_rule: rules.map(r => {
        const counts = eventsByRule.get(r.id)
        return {
          rule_id: r.id, title: r.title, mode: r.mode,
          approved_count: counts?.approved ?? 0,
          rejected_count: counts?.rejected ?? 0,
          expired_count: counts?.expired ?? 0,
        }
      }),
    })
  })
}
