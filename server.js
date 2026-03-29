// CERBERUS NOTIFIER BACKEND
// Deploy to Render
// Set environment variable: API_KEY=cerberus786

const express   = require('express');
const http      = require('http');
const WebSocket = require('ws');

const app    = express();
const server = http.createServer(app);
const wss    = new WebSocket.Server({ server });

app.use(express.json());

const PORT    = process.env.PORT    || 3000;
const API_KEY = process.env.API_KEY || 'cerberus786';

let finds = [];

function broadcast(data) {
    const msg = JSON.stringify(data);
    wss.clients.forEach(c => {
        if (c.readyState === WebSocket.OPEN) c.send(msg);
    });
}

// Remove entries older than 15 seconds
setInterval(() => {
    const before = finds.length;
    finds = finds.filter(f => Date.now() - f._ts < 15000);
    if (finds.length !== before) {
        broadcast({ type: 'clear_expired', finds });
    }
}, 1000);

// POST /submit — scanner sends brainrot data
app.post('/submit', (req, res) => {
    const key = req.headers['x-api-key'];
    if (key !== API_KEY) {
        console.log(`[!] Unauthorized request — key: ${key}`);
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const b = req.body;
    if (!b || !b.name) return res.status(400).json({ error: 'Missing name' });

    const entry = {
        type:     'brainrot',
        name:     b.name     || 'Unknown',
        gen:      b.gen      || '?/s',
        mutation: b.mutation || 'None',
        value:    b.value    || 0,
        job_id:   b.job_id   || '',
        place_id: b.place_id || '',
        players:  b.players  || 0,
        _ts:      Date.now(),
    };

    finds.push(entry);
    broadcast(entry);
    console.log(`[+] ${entry.name} | ${entry.gen} | Mut: ${entry.mutation} | job:${entry.job_id} | players:${entry.players}`);
    res.json({ ok: true });
});

// GET / — health check
app.get('/', (_req, res) => res.send('Cerberus Notifier online ✅'));

// GET /status — see how many clients connected
app.get('/status', (_req, res) => {
    res.json({
        clients: wss.clients.size,
        finds_cached: finds.length,
        uptime: process.uptime()
    });
});

// WebSocket — send cached finds to new connections
wss.on('connection', ws => {
    console.log(`[WS] +1 client (${wss.clients.size} total)`);
    // Send all non-expired finds so late joiners catch up
    finds.forEach(f => {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(f));
        }
    });
    ws.on('close', () => console.log(`[WS] -1 client (${wss.clients.size} total)`));
});

server.listen(PORT, () => console.log(`✅ Cerberus backend running on port ${PORT}`));
