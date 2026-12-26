// The 15 characters who hang from the balloons, and what Mossy burps back up.
// Each person is drawn around x=125: head at y=130, body to y=170, feet at y=200.
// Each item floats on the water at y=222. pitch changes the scream (1 = normal, higher = squeakier).
const INK = '#1C2C4C';
const f = (fill, d, more = '') => `<path fill="${fill}" d="${d}" ${more}/>`;
const line = (d, stroke = INK, w = 2, more = '') => `<path d="${d}" fill="none" style="stroke:${stroke};stroke-width:${w}" ${more}/>`;
const worn = (item, y = -100, s = 1, x = 0) => `<g transform="translate(${125 - 125 * s + x} ${222 - 222 * s + y}) scale(${s})">${item}</g>`;

const TOP = 'M113 144q12-5 24 0l2 25q-14 5-28 0z', DRESS = 'M114 144q11-5 22 0l9 34q-20 6-40 0z', COAT = 'M112 144q13-5 26 0l4 36q-17 5-34 0z';
function person({ skin = '#F2C79C', cloth, body = TOP, legs = null, boots = '#3A3F4F', back = '', front = '', hairBack = '', hair = '', face = '', hat = '', shades = false }) {
  const limb = d => `<path class="limb" d="${d}"${legs ? ` style="stroke:${legs}!important;stroke-width:5"` : ''}/>`;
  return `<g class="zed">${back}
    <path class="limb arm" d="M122 144L122 114M128 144L127 114"/>
    <path class="limb arm wave wl" d="M120 147l-20-17"/><path class="limb arm wave wr" d="M130 147l20-18"/>
    <g class="legs">${limb('M119 171l-5 13 1 12')}${limb('M131 171l5 13-1 12')}${f(boots, 'M108 200q0-6 7-6h3v6zM143 200q0-6-7-6h-3v6z')}</g>
    ${f(cloth, body)}${front}${hairBack}
    <circle cx="125" cy="130" r="13" fill="${skin}"/>${face}
    ${shades ? '' : '<circle class="ink" cx="120.500" cy="130" r="1.900"/><circle class="ink" cx="129.500" cy="130" r="1.900"/>'}
    <path class="mouth smile" d="M120 135.500q5 4.500 10 0"/><ellipse class="mouth aah" cx="125" cy="137" rx="3.600" ry="4.600"/><path class="mouth worry" d="M121 137.500q4-4 8 0"/>
    ${hair}${hat}</g>`;
}

/* ---------- things that float ---------- */
const I = {
  explorer: f('#D9A85B', 'M107 222q18-8 36 0-3 4-18 3-15 1-18-3z') + f('#D9A85B', 'M114 220q1-12 11-12t11 12z') + line('M114 219q11-3 22 0', '#E8503A', 2.4),
  police: f('#2F5DB3', 'M101 210q24-19 48 0l-7 9h-34z') + f('#16233F', 'M108 218h34l5 6q-22 8-44 0z') + f('#F2C230', 'M125 203l2.600 5 5.400.7-4 3.800 1 5.500-5-2.700-5 2.700 1-5.500-4-3.800 5.400-.7z', 'stroke-width="1.200"'),
  ruler: f('#7CC8EA', 'M101 229V188L152 229zM110 221V206L128 221z', 'fill-rule="evenodd"') + line('M101 196h5M101 203h4M101 210h5M101 217h4M112 229v-4M121 229v-3M130 229v-4M139 229v-3', INK, 1.6),
  flowers: f('#F3D27A', 'M96 221q29-12 58 0-4 6-29 5-25 1-29-5z') + f('#F3D27A', 'M110 219q1-16 15-16t15 16z')
    + [[112, 217, '#E8503A'], [121, 214, '#fff'], [130, 214, '#EC6FA0'], [139, 217, '#7A5BC7']].map(([x, y, c]) => `<g stroke-width="1.200">${[0, 72, 144, 216, 288].map(a => `<circle cx="${(x + 3.4 * Math.sin(a / 57.3)).toFixed(1)}" cy="${(y - 3.4 * Math.cos(a / 57.3)).toFixed(1)}" r="2.700" fill="${c}"/>`).join('')}<circle cx="${x}" cy="${y}" r="2" fill="#F2C230"/></g>`).join(''),
  mask: f('#1B1F2B', 'M99 213q14-8 26-1 12-7 26 1 1 15-11 15-9 0-15-7-6 7-15 7-12 0-11-15z') + f('#fff', 'M106 217q7-5 13 1-6 6-13-1zM144 217q-7-5-13 1 6 6 13-1z', 'stroke-width="1.200"') + line('M99 215l-8-5M99 217l-9 2M151 215l8-5M151 217l9 2', '#1B1F2B', 2.4),
  postbag: `<g class="letters">${f('#fff', 'M88 216l17-4 3 11-17 4z') + line('M88 216l10 5 7-9', INK, 1.4) + f('#FFF3D0', 'M147 209l16 5-4 11-16-5z') + line('M147 209l5 9 11-4', INK, 1.4)}</g>`
    + line('M108 211Q125 178 142 211', '#5A3517', 3.4) + f('#A9652F', 'M104 208h42l-3 22h-36z') + f('#C27B3E', 'M103 206h44l-4 13q-18 6-36 0z') + f('#F2C230', 'M121 217h8v6h-8z', 'stroke-width="1.400"'),
  helmet: f('#D9301F', 'M99 222q26-10 52 0 2 4-5 5-21-5-42 0-7-1-5-5z') + f('#E8402A', 'M108 219q0-21 17-21t17 21q-17-5-34 0z') + line('M125 198v9M115 202q-3 6-3 14M135 202q3 6 3 14', '#A81F12', 2) + f('#F2C230', 'M118 207q7-4 14 0 0 10-7 13-7-3-7-13z', 'stroke-width="1.600"'),
  sunhat: f('#F0D08A', 'M88 220q37-14 74 0-5 8-37 6-32 2-37-6z') + f('#F0D08A', 'M108 218q2-18 17-18t17 18q-17-4-34 0z') + line('M108 216q17-5 34 0', '#E8503A', 4) + line('M97 220q28-6 56 0', '#B98F3E', 1.2),
  shades: line('M97 211l-7 7M153 211l7 7', '#D6336C', 3.4) + f('#D6336C', 'M96 208q14-4 27 2h4q13-6 27-2 2 19-13 19-12 0-14-12h-4q-2 12-14 12-15 0-13-19z') + f('#2B2540', 'M100 211q11-2 19 2-1 10-9 10-11 0-10-12zM150 211q-11-2-19 2 1 10 9 10 11 0 10-12z', 'stroke-width="1.200"') + line('M104 214l5-1M135 215l5-1', '#fff', 2),
  parcel: f('#C98F52', 'M103 200h44v28h-44z') + f('#E3B57C', 'M103 200l6-8h32l6 8z') + f('#FF7A1A', 'M120 192h10l1 36h-12z', 'stroke-width="1.400"') + line('M108 222h7M108 218h5', INK, 1.6),
  boba: f('#C98F52', 'M101 208h48v21h-48z') + f('#E3B57C', 'M101 208l-11-9 13-3 10 12zM149 208l11-9-13-3-10 12z') + f('#F6E3C8', 'M114 186h22l-3 22h-16z') + f('#C98A5E', 'M115 192h20l-2 16h-16z', 'stroke-width="1.200"') + line('M127 188l5-15', '#EC6FA0', 4)
    + [[120, 205], [125, 203], [130, 205], [123, 199.5]].map(([x, y]) => `<circle class="ink" cx="${x}" cy="${y}" r="1.900"/>`).join('') + f('#FF7A1A', 'M101 215h48v6h-48z', 'stroke-width="1.400"'),
  toque: f('#fff', 'M108 210q-12-2-9-12 3-9 13-6 4-10 13-10t13 10q10-3 13 6 3 10-9 12z') + f('#F4F4F4', 'M108 208h34v17q-17 5-34 0z') + line('M116 209v8M125 209v9M134 209v8', '#B9C0CC', 1.6),
  cat: `<g class="puss">${line('M146 220q15 0 12-15-1-7 5-8', '#E8873A', 6) + line('M146 220q15 0 12-15-1-7 5-8', INK, 1.4) + f('#F0973F', 'M106 227q-2-21 12-26h16q12 6 12 26-20 5-40 0z') + f('#F0973F', 'M104 206l-4-19 12 7q10-3 20 0l12-7-4 19q-4 9-18 9t-18-9z') + line('M118 194v6M122 193v7M126 194v6', '#B5601B', 2)
    + `<circle cx="113" cy="204" r="3.600" fill="#FFF3B0" stroke-width="1.200"/><circle cx="131" cy="204" r="3.600" fill="#FFF3B0" stroke-width="1.200"/><circle class="ink" cx="113.500" cy="205" r="1.700"/><circle class="ink" cx="130.500" cy="205" r="1.700"/>` + line('M107 198l10 4M137 198l-10 4', INK, 2.4) + line('M117 212q5-4 10 0M100 208l-9-2M100 211l-9 2M144 208l9-2M144 211l9 2', INK, 1.5) + f('#EC6FA0', 'M120 207h4l-2 2.500z', 'stroke-width=".8"')}</g>`,
  steth: line('M104 190q-6 30 17 32t17-30', '#2B3A55', 4.6) + line('M104 190l-4-5M138 192l4-6', '#AEB8C6', 4) + line('M121 222q2 12 16 8 13-4 11-16', '#2B3A55', 4.6) + `<circle cx="148" cy="210" r="8" fill="#C9D2DE"/><circle cx="148" cy="210" r="4" fill="#fff" stroke-width="1.400"/>`,
  snake: `<g class="snake">${['M86 224q10-15 20 0t20 0 20 0'].map(d => `<path class="s-out" d="${d}"/><path class="s-in" d="${d}"/><path class="s-dot" d="${d}"/>`).join('')}${f('#6CBF3F', 'M142 226q-2-14 10-17 14-1 14 8-1 9-14 10z') + '<circle cx="154" cy="213" r="2.800" fill="#fff" stroke-width="1"/><circle class="ink" cx="155" cy="213" r="1.400"/>' + line('M166 218l8 0 4-3M174 218l4 3', '#D9301F', 1.8)}</g>`
};

/* ---------- people ---------- */
const longHair = c => f(c, 'M111 128q-1-15 14-15t14 15l3 23q-6 3-9-2l-1-18h-14l-1 18q-3 5-9 2z');
const fringe = c => f(c, 'M112 128q0-14 13-14t13 14q-7-1-12-7-4 6-14 7z');
const tuft = c => f(c, 'M112 127q-1-13 13-13t13 13q-4-5-13-5t-13 5z');
const glasses = line('M115.500 130a5 5 0 1010 0 5 5 0 10-10 0M124.500 130a5 5 0 1010 0 5 5 0 10-10 0', INK, 1.5);
const star = f('#F2C230', 'M118 150l1.300 2.600 2.900.4-2.100 2 .5 2.900-2.600-1.400-2.600 1.400.5-2.900-2.100-2 2.900-.4z', 'stroke-width=".8"');

export const CAST = [
  { id: 'zed', name: 'Zed', pitch: 1, item: I.explorer, draw: person({ cloth: '#E8503A', boots: '#7A4B2A', front: line('M116 144l18 25'), hat: worn(I.explorer) }) },
  { id: 'police', name: 'The policeman', pitch: .85, item: I.police, draw: person({ skin: '#C98E5F', cloth: '#5B8DE0', legs: '#23407A', boots: '#16233F', front: line('M112 165h27', '#16233F', 4) + star + line('M125 143v20', INK, 1.4), hat: worn(I.police, -99, .92) }) },
  { id: 'teacher', name: 'The teacher', pitch: 1.35, item: I.ruler, draw: person({ skin: '#F6D3AE', cloth: '#2F9E8F', body: DRESS, boots: '#7A3B52', hairBack: longHair('#3A2A22'), hair: fringe('#3A2A22'), face: glasses, front: worn(I.ruler, -51, .62, 22) }) },
  { id: 'flower', name: 'The lady in the flower hat', pitch: 1.5, item: I.flowers, draw: person({ skin: '#F2C79C', cloth: '#F08CB4', body: DRESS, boots: '#C2447A', front: line('M111 158q14 5 28 0', '#fff', 3), hairBack: longHair('#8A4B26'), hat: worn(I.flowers) }) },
  { id: 'burglar', name: 'The burglar', pitch: .75, item: I.mask, draw: person({ cloth: '#fff', legs: '#2B2F3E', boots: '#1B1F2B', shades: true, front: line('M113 150q12 4 24 0M112.500 157q12.500 4 25 0M112 164q13 4 26 0', '#1B1F2B', 3.4), face: worn(I.mask, -90, .62), hat: f('#2B2F3E', 'M111 125q0-15 14-15t14 15q-14-4-28 0z') }) },
  { id: 'postman', name: 'The postman', pitch: 1.05, item: I.postbag, draw: person({ skin: '#A8703F', cloth: '#3E7FD0', legs: '#2B4C80', boots: '#3A2A22', front: line('M114 145l24 20', '#5A3517', 3) + worn(I.postbag.replace(/<g class="letters">.*?<\/g>/s, ''), -47, .6, 20), hat: f('#D9301F', 'M110 124q0-14 15-14t15 14z') + f('#8E1C10', 'M110 123q16-5 32 1-14 4-32-1z') }) },
  { id: 'fire', name: 'The fireman', pitch: .9, item: I.helmet, draw: person({ skin: '#F2C79C', cloth: '#3A3F4F', body: COAT, legs: '#3A3F4F', boots: '#F2C230', front: line('M111 152h28M109 172h33', '#F7E04B', 4) + line('M125 143v35', '#C9D2DE', 2), face: line('M119 134.500q6-3 12 0', '#5A3517', 3), hat: worn(I.helmet, -99, .92) }) },
  { id: 'tourist', name: 'The tourist', pitch: .95, item: I.sunhat, draw: person({ skin: '#F7B99A', cloth: '#2FB3C4', legs: '#F7B99A', boots: '#B98F3E', shades: true, front: f('#F2C230', 'M116 148l4 3-4 3zM131 150l4 3-4 4zM119 160l4 3-4 3z', 'stroke-width=".8"') + line('M117 144l8 14 8-14', INK, 1.6) + f('#2B2F3E', 'M118 156h14v10h-14z') + '<circle cx="125" cy="161" r="3.200" fill="#AEB8C6"/>', face: worn(I.shades, -91, .45), hat: worn(I.sunhat, -101, .88) }) },
  { id: 'touristf', name: 'The holidaymaker', pitch: 1.4, item: I.shades, draw: person({ skin: '#D9A074', cloth: '#FFD65C', body: DRESS, boots: '#E8503A', shades: true, front: '<circle cx="118" cy="154" r="3" fill="#E8503A"/><circle cx="131" cy="161" r="3" fill="#E8503A"/><circle cx="116" cy="169" r="3" fill="#E8503A"/><circle cx="130" cy="172" r="3" fill="#E8503A"/>', hairBack: longHair('#1F1A1A'), face: worn(I.shades, -90, .56), hat: worn(I.sunhat.replaceAll('#F0D08A', '#FBE9EF').replace('#E8503A', '#D6336C'), -102, .9) }) },
  { id: 'rider', name: 'The delivery man', pitch: .9, item: I.parcel, draw: person({ skin: '#8D5A34', cloth: '#FF7A1A', legs: '#2B2F3E', back: worn(I.parcel, -55, 1.05, 0), front: line('M113 158h25', '#fff', 3.4) + line('M125 143v26', INK, 1.4), hat: f('#FF7A1A', 'M109 129q-1-19 16-19t16 19q-3-6-16-6t-16 6z') + line('M125 110v12', '#fff', 3) }) },
  { id: 'riderf', name: 'The delivery woman', pitch: 1.3, item: I.boba, draw: person({ skin: '#F6D3AE', cloth: '#FF7A1A', legs: '#40557F', back: worn(I.parcel, -55, 1.05, 0), front: line('M113 158h25', '#fff', 3.4) + line('M125 143v26', INK, 1.4), hairBack: f('#2A1C18', 'M137 126q14 4 11 24-8-2-10-14z'), hair: fringe('#2A1C18'), hat: f('#FF7A1A', 'M109 127q-1-18 16-18t16 18q-3-7-16-7t-16 7z') + line('M125 109v10', '#fff', 3) }) },
  { id: 'chef', name: 'The chef', pitch: .8, item: I.toque, draw: person({ skin: '#F2C79C', cloth: '#fff', body: COAT, legs: '#6B7487', boots: '#1B1F2B', front: f('#D9301F', 'M116 143q9 6 18 0l-6 9h-6z') + [155, 163, 171].map(y => `<circle class="ink" cx="121" cy="${y}" r="1.500"/><circle class="ink" cx="130" cy="${y}" r="1.500"/>`).join(''), face: f('#5A3517', 'M125 133q-4-3-9 1 5 3 9 0 4 3 9 0-5-4-9-1z', 'stroke-width="1"'), hat: worn(I.toque, -103, .9) }) },
  { id: 'catlady', name: 'The cat lady', pitch: 1.6, item: I.cat, draw: person({ skin: '#F6D3AE', cloth: '#7A5BC7', body: DRESS, boots: '#4B3585', front: line('M125 143v36', '#fff', 1.6), hairBack: f('#D5D9E2', 'M110 130q-2-18 15-18t15 18q2 9-4 9h-22q-6 0-4-9z'), face: glasses, hat: worn(I.cat, -106, .74) }) },
  { id: 'doctor', name: 'The doctor', pitch: 1.2, item: I.steth, draw: person({ skin: '#B87C4C', cloth: '#fff', body: COAT, legs: '#4FA3B5', boots: '#fff', front: f('#7CD0DD', 'M119 143h12l-6 13z') + line('M125 156v24', INK, 1.4) + worn(I.steth, -52, .66, 2), hairBack: f('#231815', 'M125 105a7 7 0 100 13 7 7 0 100-13z'), hair: tuft('#231815') }) },
  { id: 'zookeeper', name: 'The zookeeper', pitch: 1.1, item: I.snake, draw: person({ skin: '#E0AC7C', cloth: '#B9A15C', legs: '#8A7A44', boots: '#5A3517', front: f('#8A7A44', 'M115 151h7v6h-7zM128 151h7v6h-7z', 'stroke-width="1.200"') + worn(I.snake, -62, .62, -1), hat: f('#4E8F3C', 'M110 125q1-15 15-15t15 15z') + f('#3C7030', 'M108 124q19-6 40 2-20 4-40-2z') }) }
];
export const byId = id => CAST.find(c => c.id === id) || CAST[0];
