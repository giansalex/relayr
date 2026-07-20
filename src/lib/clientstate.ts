import { lcdGet } from './lcd'

export interface Height {
  revisionNumber: bigint
  revisionHeight: bigint
}

interface RestHeight {
  revision_number: string
  revision_height: string
}

function toHeight(h: RestHeight): Height {
  return { revisionNumber: BigInt(h.revision_number), revisionHeight: BigInt(h.revision_height) }
}

interface ClientTarget {
  clientId: string
  connectionId: string
}

// channel → connection → client is immutable; memoize per (host, channel)
const clientTargets = new Map<string, Promise<ClientTarget>>()

/** Resolve the light client living ON hostChain that tracks the channel's counterparty. */
export function resolveClient(hostChainId: string, channelId: string): Promise<ClientTarget> {
  const key = `${hostChainId}/${channelId}`
  let target = clientTargets.get(key)
  if (!target) {
    target = (async () => {
      const chan: { channel: { connection_hops: string[] } } = await lcdGet(
        hostChainId,
        `/ibc/core/channel/v1/channels/${channelId}/ports/transfer`,
      )
      const connectionId = chan.channel.connection_hops[0]
      const conn: { connection: { client_id: string } } = await lcdGet(
        hostChainId,
        `/ibc/core/connection/v1/connections/${connectionId}`,
      )
      return { clientId: conn.connection.client_id, connectionId }
    })()
    target.catch(() => clientTargets.delete(key))
    clientTargets.set(key, target)
  }
  return target
}

export interface ClientInfo extends ClientTarget {
  status: string
  latestHeight: Height
}

export async function fetchClientInfo(hostChainId: string, channelId: string): Promise<ClientInfo> {
  const target = await resolveClient(hostChainId, channelId)
  const [stateRes, statusRes] = await Promise.all([
    lcdGet<{ client_state: { latest_height: RestHeight } }>(
      hostChainId,
      `/ibc/core/client/v1/client_states/${target.clientId}`,
    ),
    lcdGet<{ status: string }>(hostChainId, `/ibc/core/client/v1/client_status/${target.clientId}`),
  ])
  return {
    ...target,
    status: statusRes.status,
    latestHeight: toHeight(stateRes.client_state.latest_height),
  }
}

/** Timestamp (epoch ms) of the consensus state stored at the given height. */
export async function fetchConsensusStateTimeMs(
  hostChainId: string,
  clientId: string,
  height: Height,
): Promise<number> {
  const res: { consensus_state: { timestamp: string } } = await lcdGet(
    hostChainId,
    `/ibc/core/client/v1/consensus_states/${clientId}/revision/${height.revisionNumber}/height/${height.revisionHeight}`,
  )
  return new Date(res.consensus_state.timestamp).getTime()
}
