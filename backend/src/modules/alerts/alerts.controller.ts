import { Request, Response, NextFunction } from 'express'
import { prisma } from '../../config/prisma'
import { Errors } from '../../utils/errors'
import { evaluateAlerts, loadActiveAlerts } from './alertEngine'

export async function listAlerts(req: Request, res: Response, next: NextFunction) {
  try {
    const { status, type, clientId, assetId } = req.query as any
    const where: any = {}
    if (status) where.status = status
    if (type) where.type = type
    if (clientId) where.clientId = clientId
    if (assetId) where.assetId = assetId

    const alerts = await prisma.alert.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        client: { select: { id: true, name: true } },
        asset: { select: { id: true, ticker: true, name: true } },
        deliveries: true,
      },
    })
    res.json({ alerts })
  } catch (err) {
    next(err)
  }
}

export async function createAlert(req: Request, res: Response, next: NextFunction) {
  try {
    const { type, condition, threshold, assetId, clientId } = req.body
    const cleanAsset = assetId && String(assetId).trim() ? String(assetId) : null
    const cleanClient = clientId && String(clientId).trim() ? String(clientId) : null
    const numericThreshold = threshold === undefined || threshold === null || threshold === '' ? null : Number(threshold)
    if (!type || !condition) throw Errors.badRequest('Informe o tipo e a condição')
    if (['PRICE', 'MARKET', 'VOLUME'].includes(type)) {
      if (!cleanAsset) throw Errors.badRequest('Escolha o ativo do alerta')
      if (condition !== 'drop3x' && (numericThreshold == null || Number.isNaN(numericThreshold))) {
        throw Errors.badRequest('Informe o limite do alerta')
      }
    }
    const alert = await prisma.alert.create({
      data: {
        type,
        condition,
        threshold: numericThreshold != null && !Number.isNaN(numericThreshold) ? numericThreshold : null,
        assetId: cleanAsset,
        clientId: cleanClient,
        userId: req.user!.id,
      },
    })
    res.status(201).json({ alert })
  } catch (err) {
    next(err)
  }
}

export async function updateAlert(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params
    const { status, condition, threshold } = req.body
    const existing = await prisma.alert.findUnique({ where: { id } })
    if (!existing) throw Errors.notFound('Alerta não encontrado')

    const alert = await prisma.alert.update({
      where: { id },
      data: { status, condition, threshold },
    })
    res.json({ alert })
  } catch (err) {
    next(err)
  }
}

export async function deleteAlert(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params
    await prisma.alert.delete({ where: { id } })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
}

export async function checkAlertsNow(_req: Request, res: Response, next: NextFunction) {
  try {
    const activeByAsset = await loadActiveAlerts()
    const ids = [...activeByAsset.keys()]
    if (ids.length === 0) {
      res.json({ checked: 0, message: 'Nenhum alerta ativo com ativo vinculado' })
      return
    }
    const quotes = await prisma.quote.findMany({
      where: { assetId: { in: ids } },
      orderBy: { updatedAt: 'desc' },
      include: { asset: { select: { ticker: true } } },
    })
    const seen = new Set<string>()
    for (const quote of quotes) {
      if (seen.has(quote.assetId)) continue
      seen.add(quote.assetId)
      await evaluateAlerts(
        quote.assetId,
        quote.asset.ticker,
        { price: quote.price, changePct1D: quote.changePct1D, volume: quote.volume },
        activeByAsset,
      )
    }
    res.json({ checked: seen.size })
  } catch (err) {
    next(err)
  }
}

export async function markAlertRead(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params
    await prisma.alertDelivery.updateMany({
      where: { id, readAt: null },
      data: { readAt: new Date() },
    })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
}