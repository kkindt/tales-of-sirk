// Stand-in so scripts in tools/ can require('./bench.js'): it loads the game's own file one folder up (one copy in memory).
module.exports = require('../bench.js');
