// Focused test of the proven abci_query path: existence proof of any live
// packet commitment, plus an absence proof for the timeout path.
// Usage: npx -y vite-node scripts/verify-proof.ts
import { ALL_DIRECTIONS } from '../src/config/channels'
import { fetchClientInfo } from '../src/lib/clientstate'
import { fetchPacketCommitments } from '../src/lib/lcd'
import { fetchRecvProof, fetchTimeoutProof } from '../src/lib/proofs'

for (const pair of ALL_DIRECTIONS) {
  const commitments = await fetchPacketCommitments(pair.src, pair.srcChannel, 100)
  if (commitments.length === 0) continue
  const seq = commitments[0].sequence
  const client = await fetchClientInfo(pair.dst, pair.dstChannel)
  console.log(`${pair.src} ${pair.srcChannel} seq ${seq}, proving at dst client height ${client.latestHeight.revisionHeight}`)
  const proof = await fetchRecvProof(pair, seq, client.latestHeight)
  console.log(`  existence proof: ${proof.length} bytes`)

  // absence proof on the dst for a far-future sequence (no receipt can exist)
  const srcClient = await fetchClientInfo(pair.src, pair.srcChannel)
  const absent = await fetchTimeoutProof(pair, seq + 1_000_000n, srcClient.latestHeight)
  console.log(`  absence proof (receipt of seq ${seq + 1_000_000n} on ${pair.dst}): ${absent.length} bytes`)
  break
}
console.log('verify-proof complete')
