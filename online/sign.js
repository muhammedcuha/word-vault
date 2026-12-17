const { sign } = require("node:crypto"),
  fs = require("node:fs"),
  path = require("node:path");
const key = fs.readFileSync(path.join(__dirname, "../data/online-signing.pem"));
function packet(origin, time = Date.now()) {
  const message = JSON.stringify({ origin, time });
  return {
    message,
    signature: sign("sha256", Buffer.from(message), key).toString("base64"),
  };
}
module.exports = { packet };
