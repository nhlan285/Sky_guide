import { Sky } from '../../app/scenery/Sky'
import { useTheme } from './useTheme.tsx'

export function SkyAtmosphere({ landing = false }: { landing?: boolean }) {
  const { visual } = useTheme()
  return (
    <div className={`sky-atmosphere${landing ? '' : ' scene--melts'}`} aria-hidden="true">
      <Sky stars={landing ? 'canvas' : 'svg'} visual={visual} mist={landing} />
    </div>
  )
}
