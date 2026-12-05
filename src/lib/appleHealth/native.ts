import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
export const isPulzIPhone = Capacitor.getPlatform() === 'ios'
export const nativeHealth = registerPlugin<{
  connect(): Promise<void>
  disconnect(): Promise<void>
  refresh(): Promise<void>
  snapshot(): Promise<{ enabled: boolean; updated: string; xml: string; issue: string }>
  addListener(name: 'updated', listener: () => void): Promise<PluginListenerHandle>
}>('PulzHealth')
