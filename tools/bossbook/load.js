/* loads the v5 game data for build.js, with small stand-ins for the browser */
var vm = require('vm'), fs = require('fs'), R = __dirname + '/../../'; global.window = global; process.env.V5 = '1';
global.localStorage = { getItem() { return null; }, setItem() {} }; global.document = { getElementById() { return {}; }, addEventListener() {} };
['data.js', 'bench.js', 'v5data.js'].forEach(f => vm.runInThisContext(fs.readFileSync(R + f, 'utf8'), { filename: f }));
module.exports = global.SIRK;
