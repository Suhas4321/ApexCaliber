// All text comes from content/sysdesign/m7-practice-rounds/practice-big-system.lesson.yaml
export const QUESTION = 'When I type "cri" into a search box, it shows five ideas, like "cricket score". Design that.'
export const ANSWERS = ['10 million searches a day.', 'The five ideas are the most searched texts that start with these letters.', 'New trends may appear an hour later.', 'No personal ideas, one language only.']
export const STEPS = [
  ['Ask', 5, 'What must it do? What can wait?'], ['Actions', 5, 'What can a person do in it?'], ['Data', 2, 'What must it remember?'],
  ['Simple drawing', 15, 'The smallest version that works.'], ['Improve', 10, 'What breaks first? Fix that.'],
]
export const POINTS = ['You asked at least three questions before you drew.', 'You worked out a number, and it decided something.', 'Your first drawing was simple, for example one table.', 'You said why it gets slow: the same question again and again.', 'You prepared the answers early, or used a cache.', 'You counted later, and not while the person waits.', 'You said what happens when one part is down.', 'You named one price of your design.']
export const SAY = 'First I ask how many searches there are and how fresh the ideas must be. With 10 million searches a day and four questions for each, that is about 400 a second. The simple version is one table with text and count, and I take the five highest that start with "cri". That works for a small site. Then it repeats the same work all day. So a worker works out the best five for each start once an hour and puts them into a cache. New searches go into a queue and are counted later. The price is that a new trend appears up to an hour late. If the cache is down, people search without ideas.'
export const FIG = {
  kind: 'system', alt: 'Asha types cri. The server reads five ready ideas from the cache. When she searches, the search goes into a queue. A worker counts once an hour and writes new ideas into the cache.',
  parts: [
    { id: 'asha', type: 'phone', label: 'Asha', at: [1, 1] }, { id: 'app', type: 'server', label: 'Server', at: [2, 1] },
    { id: 'ideas', type: 'cache', label: 'Ready ideas', tag: '5 for each start', at: [3, 1] }, { id: 'q', type: 'queue', label: 'Searches', at: [2, 2] },
    { id: 'w', type: 'worker', label: 'Counter', at: [3, 2] }, { id: 'db', type: 'database', label: 'Counts', at: [4, 2] }],
  links: [['asha', 'app'], ['app', 'ideas'], ['app', 'q'], ['q', 'w'], ['w', 'db'], ['w', 'ideas']].map(([from, to]) => ({ from, to })),
  steps: [
    { say: 'This is the whole design. Press Next to follow one search.' },
    { say: 'Asha types three letters and waits for a moment. Her phone asks.', moves: [{ from: 'asha', to: 'app', carry: 'cri' }] },
    { say: 'The server looks up "cri". The five ideas are ready, so nothing is worked out now.', moves: [{ from: 'app', to: 'ideas' }, { from: 'ideas', to: 'app', carry: '5 ideas' }] },
    { say: 'She sees them at once and taps the first.', moves: [{ from: 'app', to: 'asha', carry: '5 ideas' }], set: { asha: { tag: 'cricket score' } } },
    { say: 'Her search goes into a queue, to be counted later.', moves: [{ from: 'app', to: 'q', carry: 'cricket score' }], set: { q: { fill: 1 } } },
    { say: 'A worker takes the searches and adds them to the counts.', moves: [{ from: 'q', to: 'w', carry: 'searches' }, { from: 'w', to: 'db', carry: '+1' }], set: { q: { fill: 0 } } },
    { say: 'Once an hour, it works out the best five for each start and puts them into the cache.', moves: [{ from: 'w', to: 'ideas', carry: 'new ideas' }], set: { ideas: { tag: 'fresh' } } }],
}
const head = (id, x, y, text) => ({ type: 'text', id, x, y, text, fontSize: 20, fontFamily: 6, strokeColor: '#5b6560' })
const note = (x, y, text) => ({ type: 'text', x, y, text, fontSize: 18, fontFamily: 5 })
const box = (id, x, y, label, w = 150) => ({ type: 'rectangle', id, x, y, width: w, height: 72, roundness: { type: 3 }, label: { text: label, fontSize: 20, fontFamily: 5 } })
const arrow = (x, y, w, h, a, b, text) => ({ type: 'arrow', x, y, width: w, height: h, points: [[0, 0], [w, h]], start: { id: a }, end: { id: b }, ...(text ? { label: { text, fontSize: 16, fontFamily: 5 } } : {}) })
export const TEMPLATE = [head('h1', 0, 0, 'Ask'), head('h2', 0, 200, 'Actions'), head('h3', 0, 360, 'Data'), head('h4', 360, 0, 'Drawing')]
export const SAMPLE = [...TEMPLATE,
  note(0, 34, 'how many searches? 10M a day\nbest 5, most searched\n1 hour late is ok'), note(0, 234, 'type letters -> 5 ideas\nsearch -> count +1'), note(0, 394, 'searches: text, count'),
  box('p', 370, 90, 'phone', 120), box('s', 610, 90, 'server'), box('d', 880, 90, 'database', 160),
  arrow(492, 126, 116, 0, 'p', 's', 'cri'), arrow(762, 126, 116, 0, 's', 'd', 'top 5'),
  note(620, 215, 'slow: same question\nagain and again\n-> cache here?')]
