import { afterEach, expect, it, vi } from 'vitest'
import { mergeCloudDays, readCloudDays } from './cloud'

afterEach(() => vi.unstubAllGlobals())

it('conserva le misure locali e unisce solo i campi trasmessi', () => {
  const local = [{ date: '2026-12-05', nightMinutes: 400, sources: ['Watch'] }]
  const cloud = [{ date: '2026-12-05', restingBpm: 62, sources: ['Comandi Rapidi'] }]
  const merged = mergeCloudDays(local, cloud)
  expect(merged).toEqual([{ ...local[0], restingBpm: 62, sources: ['Watch', 'Comandi Rapidi'] }])
  expect(mergeCloudDays(merged, cloud)).toEqual(merged)
})

it('rifiuta un riepilogo remoto malformato prima di modificare il diario', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([{ date: 'errata' }])))
  await expect(readCloudDays('test')).rejects.toThrow('non valido')
})
