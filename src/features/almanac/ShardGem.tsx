/** Red shards are cut and filled, black ones are hollow, so the two differ without colour. */
export function ShardGem({ strong }: { strong: boolean }) {
  return <svg className={`shard-gem shard-gem--${strong ? 'red' : 'black'}`} viewBox="0 0 16 22" width="16" height="22" aria-hidden="true" focusable="false">
    <path className="shard-gem__body" d="M8 1 14.5 8.5 8 21 1.5 8.5Z" />
    {strong ? <path className="shard-gem__facet" d="M8 1 5.4 8.5 8 21 10.6 8.5ZM1.5 8.5H14.5" /> : null}
  </svg>
}
