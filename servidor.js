// Servidor local do jogo.
//   node servidor.js           só neste computador
//   node servidor.js celular   também para celulares no mesmo Wi-Fi
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path");
const PORT = Number(process.env.PORT) || 5600;
const phone = process.argv[2] === "celular";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
// Só os arquivos do jogo ficam acessíveis.
const ALLOWED = /^\/(index\.html|manifest\.json|service-worker\.js|(js|css|assets)\/[\w-]+\.\w+)$/;

const server = http.createServer((req, res) => {
  const name = req.url.split("?")[0].replace(/^\/$/, "/index.html");
  if (!ALLOWED.test(name)) { res.writeHead(404).end("Não encontrado"); return; }
  fs.readFile(path.join(__dirname, name), (error, data) => {
    if (error) { res.writeHead(404).end("Não encontrado"); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(name)] || "application/octet-stream", "Cache-Control": "no-cache" }).end(data);
  });
});
server.on("error", error => {
  console.error(error.code === "EADDRINUSE" ? `A porta ${PORT} já está em uso. Feche o outro servidor do jogo e tente de novo.` : error.message);
  process.exit(1);
});
server.listen(PORT, phone ? "0.0.0.0" : "127.0.0.1", () => {
  console.log(`\nNeste computador:  http://localhost:${PORT}`);
  if (!phone) return;
  const addresses = Object.entries(os.networkInterfaces())
    .filter(([name]) => !/vEthernet|WSL|Docker|VirtualBox|VMware|Loopback/i.test(name))
    .flatMap(([name, list]) => list.filter(i => i.family === "IPv4" && !i.internal && !i.address.startsWith("169.254.")).map(i => ({ name, address: i.address })));
  for (const { name, address } of addresses) console.log(`No celular (${name}):  http://${address}:${PORT}`);
  if (!addresses.length) console.log("Nenhuma rede encontrada. Conecte o computador ao Wi-Fi.");
  console.log("\nO celular precisa estar no mesmo Wi-Fi. Para desligar: Ctrl + C\n");
});
