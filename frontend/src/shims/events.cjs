// Like ./stream.cjs: some libraries of Mesh need it to load, and never use it.

function EventEmitter() {}

module.exports = Object.assign(EventEmitter, { EventEmitter });
