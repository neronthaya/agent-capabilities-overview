// Run with: node padel/table/build.js   Writes index.html.
const fs = require('fs'), path = require('path'), at = f => path.join(__dirname, f);
const src = fs.readFileSync(at('../index.html'), 'utf8');
// Stand-ins who took over a player's place on the day. The schedule page keeps the original names.
const STAND_INS = { Harshini: 'Arthie', Arravin: 'Nirushan' };
const all = JSON.parse(src.match(/const M=(\[[\s\S]*?\]\]);\n/)[1], (k, v) => STAND_INS[v] || v);
const rows = '[\n' + all.filter(m => m[0] > 1).map(m => '  ' + JSON.stringify(m)).join(',\n') + '\n]';
// Each logo has a clear background and two versions: sponsors/<file>-light for the cream page, -dark for dark mode.
const TYPES = { svg: 'image/svg+xml', png: 'image/png' };
const sponsors = [['ViboraVault', 'viboravault.png'], ['Tenzing', 'tenzing.svg'], ['Moonshot Padel', 'moonshot.png'], ['Casuarina Tree', 'casuarina.png']].map(([name, file]) => {
  const [base, ext] = file.split('.');
  return [name, ...['light', 'dark'].map(v => `data:${TYPES[ext]};base64,` + fs.readFileSync(at(`sponsors/${base}-${v}.${ext}`)).toString('base64'))];
});
const js = '\n' + fs.readFileSync(at('app.js'), 'utf8').replace('/*MATCHES*/', () => rows).replace('/*SPONSORS*/', () => JSON.stringify(sponsors));
const mod = { exports: {} }; new Function('module', js)(mod);
fs.writeFileSync(at('index.html'), mod.exports.pageHtml('\n' + fs.readFileSync(at('app.css'), 'utf8'), js, 'data:image/png;base64,' + fs.readFileSync(at('logo.png')).toString('base64')));
module.exports = mod.exports;
if (require.main === module) console.log(mod.exports.MATCHES.length + ' scored matches');
