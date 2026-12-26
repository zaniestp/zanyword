// The hand-drawn scene: Zed the explorer, seven balloons and Mossy the crocodile.
const COLORS = ['#E8503A', '#F2A71B', '#2F9E8F', '#7A5BC7', '#EC6FA0', '#3E7FD0', '#8DB63C'];
// balloon centre positions, measured from Zed's hands
const SPOTS = [[0, -88], [-45, -48], [46, -50], [-25, -74], [27, -75], [-15, -44], [17, -45]];

const balloon = (i, [x, y]) => `
  <g class="balloon" data-b="${i}">
    <path class="string" d="M${x} ${y + 20} Q${x * .7 + 3} ${y * .45} 0 0"/>
    <g class="skin" style="transform-origin:${x}px ${y}px">
      <path fill="${COLORS[i]}" d="M${x} ${y + 19} C${x - 13} ${y + 12} ${x - 17} ${y - 2} ${x - 14} ${y - 10} C${x - 10} ${y - 21} ${x + 11} ${y - 21} ${x + 15} ${y - 9} C${x + 17} ${y - 1} ${x + 12} ${y + 12} ${x} ${y + 19}Z"/>
      <path class="shine" d="M${x - 8} ${y - 6} Q${x - 7} ${y - 12} ${x - 2} ${y - 13}"/>
      <path fill="${COLORS[i]}" d="M${x - 3} ${y + 23} L${x} ${y + 18} L${x + 4} ${y + 23}Z"/>
    </g>
    <path class="burst" d="M${x - 16} ${y - 12}l-7-6M${x + 15} ${y - 13}l7-6M${x} ${y - 20}v-9M${x - 18} ${y + 4}l-9 2M${x + 18} ${y + 4}l9 2M${x - 9} ${y + 16}l-5 7M${x + 10} ${y + 15}l5 7"/>
  </g>`;

const ZED = `<g class="zed">
      <path class="limb arm" d="M122 144L122 114M128 144L127 114"/>
      <path class="limb arm wave wl" d="M120 147l-20-17"/><path class="limb arm wave wr" d="M130 147l20-18"/>
      <path class="shirt" d="M113 144q12-5 24 0l2 25q-14 5-28 0z"/>
      <path class="strap" d="M116 144l18 25"/>
      <g class="legs"><path class="limb leg l" d="M119 171l-5 13 1 12"/><path class="limb leg r" d="M131 171l5 13-1 12"/>
      <path class="boot" d="M108 200q0-6 7-6h3v6zM143 200q0-6-7-6h-3v6z"/></g>
      <circle class="face" cx="125" cy="130" r="13"/>
      <circle class="ink" cx="120.500" cy="130" r="1.900"/><circle class="ink" cx="129.500" cy="130" r="1.900"/>
      <path class="mouth smile" d="M120 135.500q5 4.500 10 0"/><ellipse class="mouth aah" cx="125" cy="137" rx="3.6" ry="4.6"/><path class="mouth worry" d="M121 137.500q4-4 8 0"/>
      <g class="hat"><path d="M107 122q18-8 36 0-3 4-18 3-15 1-18-3z"/><path d="M114 120q1-12 11-12t11 12z"/><path class="band" d="M114 119q11-3 22 0"/></g>
    </g>`;

export function sceneSVG(max = 7) {
  return `<svg viewBox="0 0 360 250" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><g class="world">
  <g class="far">
    <circle class="sun" cx="306" cy="46" r="19"/>
    <path class="cloud c1" d="M26 74c-9 0-12-14-1-16 1-12 18-14 23-4 9-5 19 2 16 10 9 2 7 11-1 11z"/>
    <path class="cloud c2" d="M262 108c-7 0-10-11-1-13 2-10 15-11 19-3 8-4 16 2 13 8 8 2 6 9-1 9z"/>
    <path class="cloud c3" d="M150 36c-7 0-10-11-1-13 2-10 15-11 19-3 8-4 16 2 13 8 8 2 6 9-1 9z"/>
    <path class="reeds back" d="M22 224v-46M22 190l-9-12M22 200l10-14M332 224v-52M332 194l10-15M332 204l-9-13M-60 224v-40M-90 224v-52M420 224v-44M450 224v-30"/>
  </g>
  <g class="croc"><g class="croc-body">
    <path class="hide" d="M206 262c-2-30 2-50 16-60 4-12 17-13 21-4 22-4 58 0 74 14 12 10 14 30 14 50z"/>
    <g class="jaw">
      <path class="hide" d="M244 212c-20-2-52-8-78-22-9-5-6-16 4-15 30 2 62 8 82 18 14 7 10 20-8 19z"/>
      <path class="tooth" d="M176 190l4 10 6-7 5 11 7-9 5 11 7-9 5 10 7-9 5 9"/>
      <circle class="ink" cx="172" cy="180" r="1.8"/>
    </g>
    <path class="hide" d="M242 236c-22 4-50 4-74-2-9-2-9-14 1-15 24-2 52-3 76-1z"/>
    <path class="tooth" d="M178 219l4-9 6 9 5-9 6 8 5-9 6 9"/>
    <circle class="eye" cx="237" cy="195" r="7"/><circle class="ink" cx="234" cy="196" r="2.8"/>
    <path class="brow" d="M226 186l16-1"/>
    <path class="scales" d="M262 200l7-8 6 9 8-7 5 10 9-5 4 11M272 220q6 4 12 0M292 226q6 4 12 0M270 236q6 4 12 0"/>
  </g></g>
  <g class="flyer"><g class="bob">
    <g class="bunch" transform="translate(124 114)">${SPOTS.slice(0, max).map((s, i) => balloon(i, s)).join('')}</g>
    ${ZED}
  </g></g>
  <g class="splash"><path d="M96 224q-8-26-22-30M112 220q-2-34-10-46M126 218V166M140 220q2-34 12-44M154 224q8-24 24-28"/></g>
  <g class="water">
    <path class="w1" d="M-400 226q15-8 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0V400H-400z"/>
    <path class="w2" d="M-400 238q15-7 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0V400H-400z"/>
    <path class="reeds" d="M44 250v-44M44 218l-10-13M44 228l10-14"/><path class="tail" d="M44 206v-13"/>
  </g>
  <g class="under">
    <g class="sinker">${ZED}</g>
    <g class="swimmer">
      <path class="leg" d="M96 20q-4 16-16 18M172 14q0 16-12 20"/>
      <path class="hide" d="M56-18Q100-36 150-21Q200-10 246-30Q220 4 160 20Q100 36 56 24z"/>
      <path class="scales" d="M92-27l6-8 7 7 7-8 7 9 7-7 7 9 7-6 6 9 8-5 6 8M100 4q6 4 12 0M130 0q6 4 12 0M118 14q6 4 12 0"/>
      <g class="bite low"><path class="hide" d="M62 4L2 10Q-7 16 3 21L62 25z"/><path class="tooth" d="M8 10l5-9 6 8 6-9 6 8 6-9 6 8"/></g>
      <g class="bite up"><path class="hide" d="M66 6L2-3Q-9-10 1-17Q32-21 70-19z"/><path class="tooth" d="M6-3l5 9 6-8 6 9 6-8 6 10 7-8"/><circle class="ink" cx="7" cy="-13" r="1.8"/></g>
      <circle class="eye" cx="66" cy="-19" r="7"/><circle class="ink" cx="63" cy="-18" r="2.800"/><path class="brow" d="M56-28l16 1"/>
    </g>
    <g class="bubbles">${[[112, 0], [126, .15], [138, .3], [104, .5], [146, .6], [120, .8], [132, 1]].map(([x, d], i) => `<circle cx="${x}" cy="300" r="${3 + i % 3 * 1.5}" style="animation-delay:${1.7 + d}s"/>`).join('')}</g>
    <text class="shout chomp" x="126" y="262">CHOMP!</text>
  </g>
  <g class="hat-float"><path d="M107 224q18-8 36 0-3 4-18 3-15 1-18-3z"/><path d="M114 222q1-12 11-12t11 12z"/></g>
  <text class="shout burp" x="178" y="196">BURP!</text>
  </g></svg>`;
}

/** Zed starts just under the top of the sky. Where that is depends on the shape of the screen, so measure it. */
function fit(el) {
  const svg = el.querySelector('svg'), w = svg?.clientWidth, ht = svg?.clientHeight;
  if (!w || !ht) return;
  const s = Math.min(w / 360, ht / 250), top = 250 - ht / s;
  const k = Math.min(.8, Math.max(.6, 84 / (195 * s)));       // 60% size, a little more on very short screens
  el.style.setProperty('--k', k.toFixed(3));
  el.style.setProperty('--x', `${(125 - 125 * k).toFixed(1)}px`);
  el.style.setProperty('--top', `${(top + 5 - 5 * k).toFixed(1)}px`);
  el.style.setProperty('--low', `${(196 - 200 * k).toFixed(1)}px`);   // feet just above the crocodile's reach
}
const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(list => list.forEach(e => fit(e.target)));

/** mood: 'play' | 'win' | 'fall' */
export function setScene(el, lives, max, mood = 'play') {
  if (el.dataset.max !== String(max) || !el.querySelector('svg')) {
    el.innerHTML = sceneSVG(max); el.dataset.max = max; watch?.observe(el);
  }
  fit(el);
  el.querySelectorAll('.balloon').forEach((b, i) => b.classList.toggle('gone', i >= lives));
  el.style.setProperty('--sink', String(1 - (Math.max(lives, 1) - 1) / Math.max(1, max - 1)));
  el.dataset.mood = mood;
  el.dataset.low = lives <= 2 && mood !== 'win';
}

export const GULL = `<svg viewBox="0 0 80 60" aria-hidden="true"><g stroke="#1C2C4C" stroke-width="2.400" stroke-linejoin="round" stroke-linecap="round">
  <path class="wing back" fill="#AEBBCB" d="M42 30Q48 8 68 4Q62 20 52 33z"/>
  <path fill="#fff" d="M14 28Q18 18 28 22Q44 26 56 32L72 30L64 40Q44 48 28 40Q18 36 14 28z"/>
  <path class="wing" fill="#D5DDE7" d="M30 30Q34 6 54 2Q52 20 46 35z"/>
  <path fill="#F2A71B" d="M15 26L3 30L15 32z"/><circle cx="21" cy="26" r="2" fill="#1C2C4C" stroke="none"/><path d="M17 21l7 1" fill="none"/></g></svg>`;

export const ICON = {
  back: '<path d="M14 5l-7 7 7 7M8 12h12"/>', gear: '<path d="M9.8 2.9L14.2 2.9L14.4 5.5L14.8 5.7L16.9 4.0L20.0 7.1L18.3 9.2L18.5 9.6L21.1 9.8L21.1 14.2L18.5 14.4L18.3 14.8L20.0 16.9L16.9 20.0L14.8 18.3L14.4 18.5L14.2 21.1L9.8 21.1L9.6 18.5L9.2 18.3L7.1 20.0L4.0 16.9L5.7 14.8L5.5 14.4L2.9 14.2L2.9 9.8L5.5 9.6L5.7 9.2L4.0 7.1L7.1 4.0L9.2 5.7L9.6 5.5Z"/><circle cx="12" cy="12" r="2.800"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M9 8.500h6l-6 7h6"/>',
  eye: '<path d="M2.500 12c4-7 15-7 19 0-4 7-15 7-19 0z"/><circle cx="12" cy="12" r="2.800"/>',
  cut: '<path d="M5 5l14 14M19 5L5 19"/>', clock: '<circle cx="12" cy="13" r="7.500"/><path d="M12 9v4l3 2M9.500 2.500h5"/>',
  share: '<path d="M12 15V3M8 7l4-4 4 4M5 12v8h14v-8"/>', edit: '<path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4"/>'
};
export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
