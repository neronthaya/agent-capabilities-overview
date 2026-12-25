// Run with: node padel/table/build.js   Writes index.html.
const fs = require('fs'), path = require('path'), at = f => path.join(__dirname, f);
const src = fs.readFileSync(at('../index.html'), 'utf8');
const all = JSON.parse(src.match(/const M=(\[[\s\S]*?\]\]);\n/)[1]);
const rows = '[\n' + all.filter(m => m[0] > 1).map(m => '  ' + JSON.stringify(m)).join(',\n') + '\n]';
// A logo saved as sponsors/<file>.svg, .png or .jpg replaces that sponsor's name.
const TYPES = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg' };
const sponsors = [['ViboraVault', 'viboravault'], ['Tenzing', 'tenzing'], ['Moonshot Padel', 'moonshot']].map(([name, file]) => {
  const ext = Object.keys(TYPES).find(e => fs.existsSync(at(`sponsors/${file}.${e}`)));
  return ext ? [name, `data:${TYPES[ext]};base64,` + fs.readFileSync(at(`sponsors/${file}.${ext}`)).toString('base64')] : [name];
});
const js = '\n' + fs.readFileSync(at('app.js'), 'utf8').replace('/*MATCHES*/', () => rows).replace('/*SPONSORS*/', () => JSON.stringify(sponsors));
const mod = { exports: {} }; new Function('module', js)(mod);
fs.writeFileSync(at('index.html'), mod.exports.pageHtml('\n' + fs.readFileSync(at('app.css'), 'utf8'), js, 'data:image/png;base64,' + fs.readFileSync(at('logo.png')).toString('base64')));
module.exports = mod.exports;
if (require.main === module) console.log(mod.exports.MATCHES.length + ' scored matches');
