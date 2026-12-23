import { Composition, registerRoot } from 'remotion'
import { DEMO_LENGTH, Demo } from './Demo'
import { Film, LENGTH } from './Film'
import { LOOP_LENGTH, Loop } from './Loop'

const FPS = 60
registerRoot(() => (
  <>
    <Composition id="short" component={Film} width={1920} height={1080} fps={FPS} durationInFrames={Math.round(LENGTH * FPS)} />
    <Composition id="loop" component={Loop} width={1920} height={1000} fps={FPS} durationInFrames={Math.round(LOOP_LENGTH * FPS)} />
    <Composition id="loop-phone" component={Loop} width={1080} height={760} fps={FPS} durationInFrames={Math.round(LOOP_LENGTH * FPS)} />
    <Composition id="demo" component={Demo} width={1920} height={1080} fps={FPS} durationInFrames={Math.round(DEMO_LENGTH * FPS)} />
  </>
))
