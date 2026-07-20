export interface ChainConfig {
  chainId: string
  name: string
  short: string
  letter: string
  color: string
  bech32Prefix: string
  /** RPC endpoints in priority order — must be CORS-enabled for browser use */
  rpc: string[]
  /** REST (LCD) endpoints in priority order */
  rest: string[]
  feeDenom: string
  displayDenom: string
  decimals: number
  gasPrice: string
  /** IBC revision number, parsed from the chain-id suffix */
  revisionNumber: bigint
  mintscanSlug: string
}

export const CHAIN_CONFIGS: ChainConfig[] = [
  {
    chainId: 'cosmoshub-4',
    name: 'Cosmos Hub',
    short: 'Hub',
    letter: 'AT',
    color: '#5E12A0',
    bech32Prefix: 'cosmos',
    rpc: ['https://rpc.cosmos.directory/cosmoshub', 'https://cosmos-rpc.polkachu.com'],
    rest: ['https://rest.cosmos.directory/cosmoshub', 'https://cosmos-api.polkachu.com'],
    feeDenom: 'uatom',
    displayDenom: 'ATOM',
    decimals: 6,
    gasPrice: '0.025uatom',
    revisionNumber: 4n,
    mintscanSlug: 'cosmos',
  },
  {
    chainId: 'osmosis-1',
    name: 'Osmosis',
    short: 'Osmosis',
    letter: 'OS',
    color: '#8B41F0',
    bech32Prefix: 'osmo',
    rpc: ['https://rpc.cosmos.directory/osmosis', 'https://osmosis-rpc.polkachu.com'],
    rest: ['https://rest.cosmos.directory/osmosis', 'https://osmosis-api.polkachu.com'],
    feeDenom: 'uosmo',
    displayDenom: 'OSMO',
    decimals: 6,
    gasPrice: '0.025uosmo',
    revisionNumber: 1n,
    mintscanSlug: 'osmosis',
  },
  {
    chainId: 'juno-1',
    name: 'Juno',
    short: 'Juno',
    letter: 'JU',
    color: '#3A2E58',
    bech32Prefix: 'juno',
    rpc: ['https://rpc.cosmos.directory/juno', 'https://juno-rpc.polkachu.com'],
    rest: ['https://rest.cosmos.directory/juno', 'https://juno-api.polkachu.com'],
    feeDenom: 'ujuno',
    displayDenom: 'JUNO',
    decimals: 6,
    gasPrice: '0.075ujuno',
    revisionNumber: 1n,
    mintscanSlug: 'juno',
  },
]

export const CHAIN_IDS = CHAIN_CONFIGS.map((c) => c.chainId)

export function chainConfig(chainId: string): ChainConfig {
  const config = CHAIN_CONFIGS.find((c) => c.chainId === chainId)
  if (!config) throw new Error(`unknown chain: ${chainId}`)
  return config
}
