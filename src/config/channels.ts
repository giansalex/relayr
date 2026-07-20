export interface ChannelPair {
  /** chain-id of the packet's source chain */
  src: string
  /** chain-id of the packet's destination chain */
  dst: string
  /** channel id on the source chain */
  srcChannel: string
  /** counterparty channel id on the destination chain */
  dstChannel: string
  port: 'transfer'
}

/** All relayable directions across the supported 3-chain mesh. */
export const ALL_DIRECTIONS: ChannelPair[] = [
  { src: 'cosmoshub-4', dst: 'osmosis-1', srcChannel: 'channel-141', dstChannel: 'channel-0', port: 'transfer' },
  { src: 'osmosis-1', dst: 'cosmoshub-4', srcChannel: 'channel-0', dstChannel: 'channel-141', port: 'transfer' },
  { src: 'cosmoshub-4', dst: 'juno-1', srcChannel: 'channel-207', dstChannel: 'channel-1', port: 'transfer' },
  { src: 'juno-1', dst: 'cosmoshub-4', srcChannel: 'channel-1', dstChannel: 'channel-207', port: 'transfer' },
  { src: 'osmosis-1', dst: 'juno-1', srcChannel: 'channel-42', dstChannel: 'channel-0', port: 'transfer' },
  { src: 'juno-1', dst: 'osmosis-1', srcChannel: 'channel-0', dstChannel: 'channel-42', port: 'transfer' },
]

export function channelBetween(src: string, dst: string): ChannelPair | undefined {
  return ALL_DIRECTIONS.find((p) => p.src === src && p.dst === dst)
}
