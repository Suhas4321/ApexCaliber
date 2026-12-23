import { Composition, registerRoot } from 'remotion'
import { Film, LENGTH } from './Film'

const FPS = 60
registerRoot(() => <Composition id="short" component={Film} width={1920} height={1080} fps={FPS} durationInFrames={Math.round(LENGTH * FPS)} />)
