// Dry-run of the relay engine against live chains — everything except signing.
// Usage: npx -y vite-node scripts/verify-relay-engine.ts
import { ALL_DIRECTIONS } from '../src/config/channels'
import { chainConfig } from '../src/config/chains'
import { fetchClientInfo } from '../src/lib/clientstate'
import { buildHeader } from '../src/lib/header'
import { fetchPendingPackets, type PendingPacket } from '../src/lib/packets'
import { fetchRecvProof } from '../src/lib/proofs'
import { Header as TendermintClientHeader } from 'cosmjs-types/ibc/lightclients/tendermint/v1/tendermint'

console.log('— discovery across all 6 directions —')
const all: PendingPacket[] = []
for (const pair of ALL_DIRECTIONS) {
  const packets = await fetchPendingPackets(pair, 5)
  all.push(...packets)
  console.log(
    `${pair.src} ${pair.srcChannel} -> ${pair.dst}: ${packets.length} pending` +
      (packets[0]
        ? ` (seq ${packets[0].sequence}, ${packets[0].transfer?.amount ?? '?'} ${packets[0].transfer?.denom ?? '?'}, commitmentOk=${packets[0].commitmentOk})`
        : ''),
  )
}

console.log('\n— client resolution (dst side of each direction) —')
const infos = await Promise.all(
  ALL_DIRECTIONS.map(async (pair) => ({ pair, info: await fetchClientInfo(pair.dst, pair.dstChannel) })),
)
for (const { pair, info } of infos) {
  console.log(
    `${pair.dst}/${pair.dstChannel} -> ${info.connectionId} -> ${info.clientId}: ${info.status}, latest ${info.latestHeight.revisionNumber}-${info.latestHeight.revisionHeight}`,
  )
}

console.log('\n— header build (MsgUpdateClient payload for the hub client on osmosis) —')
const hubOnOsmo = infos.find(({ pair }) => pair.src === 'cosmoshub-4' && pair.dst === 'osmosis-1')!
const built = await buildHeader('cosmoshub-4', hubOnOsmo.info.latestHeight)
const encoded = TendermintClientHeader.encode(built.header).finish()
console.log(
  `built header to height ${built.height}, trusted ${hubOnOsmo.info.latestHeight.revisionHeight}, ` +
    `${built.header.validatorSet?.validators.length} vals (proposer set: ${!!built.header.validatorSet?.proposer}), ` +
    `${built.header.trustedValidators?.validators.length} trusted vals, encoded ${encoded.length} bytes`,
)

console.log('\n— recv proof fetch (first relayable packet) —')
const candidate = all.find((p) => {
  const info = infos.find(({ pair }) => pair === p.pair)!.info
  return p.commitmentOk && BigInt(p.sendHeight) < info.latestHeight.revisionHeight
})
if (!candidate) {
  console.log('no packet currently relayable without a client update — skipping proof fetch')
} else {
  const info = infos.find(({ pair }) => pair === candidate.pair)!.info
  const proof = await fetchRecvProof(candidate.pair, candidate.sequence, info.latestHeight)
  console.log(
    `proof for ${candidate.pair.src} seq ${candidate.sequence} at height ${info.latestHeight.revisionHeight}: ${proof.length} bytes ` +
      `(src revision ${chainConfig(candidate.pair.src).revisionNumber})`,
  )
}
console.log('\nverify-relay-engine complete')
