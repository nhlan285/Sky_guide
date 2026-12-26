import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { spiritById } from '../../data/archive/archive'

export const spiritUrl = (id: string) => `/spirits/${id}`
/** Spirit names that open their trees. */
export function SpiritLinks({ ids }: { ids: readonly string[] }) {
  return <>{ids.map((id, index) => <Fragment key={id}>{index ? ', ' : null}<Link className="spirit-link" to={spiritUrl(id)}>{spiritById.get(id)?.name ?? id}</Link></Fragment>)}</>
}
