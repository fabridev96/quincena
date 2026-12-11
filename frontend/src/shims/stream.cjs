// Some libraries of Mesh extend the streams of Node.js when they load, but
// this app never streams anything. These empty classes let them load.

function Stream() {}

module.exports = Object.assign(Stream, {
  Stream,
  Duplex: Stream,
  PassThrough: Stream,
  Readable: Stream,
  Transform: Stream,
  Writable: Stream,
});
