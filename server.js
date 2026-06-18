const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;

const server = http.createServer((req, res) => {
    let filePath = req.url === '/' ? '/index.html' : req.url;
    const extname = path.extname(filePath);
    let contentType = 'text/html';

    if (extname === '.css') contentType = 'text/css';
    if (extname === '.js') contentType = 'application/javascript';

    fs.readFile(path.join(__dirname, 'public', filePath), (err, content) => {
        if (err) {
            res.writeHead(404);
            res.end('Arquivo não encontrado');
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content);
        }
    });
});

const wss = new WebSocket.Server({ server });

let gameState = {
    coins: [],
    players: {},
    scores: {}
};

function generateCoins() {
    const coins = [];
    for (let i = 0; i < 20; i++) {
        coins.push({
            id: i,
            x: Math.random() * 800,
            y: Math.random() * 600,
            collected: false
        });
    }
    return coins;
}

gameState.coins = generateCoins();

function broadcastGameState() {
    const state = {
        type: 'gameState',
        coins: gameState.coins.filter(c => !c.collected),
        players: gameState.players,
        scores: gameState.scores
    };
    
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify(state));
        }
    });
}

//quando o jogador 'come' moeda
function digerirMoeda(playerId, playerPos) {
    const player = gameState.players[playerId];
    if (!player) return;

    gameState.coins.forEach(coin => {
        if (!coin.collected) {
            const dx = player.x - coin.x;
            const dy = player.y - coin.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < 40) { // Raio de coleta
                coin.collected = true;
                gameState.scores[playerId] = (gameState.scores[playerId] || 0) + 10;
                
                //gera moeda em uma possição aleatória com math.random
                setTimeout(() => {
                    coin.x = Math.random() * 800;
                    coin.y = Math.random() * 600;
                    coin.collected = false;
                    broadcastGameState();
                }, 1000);
            }
        }
    });
}

//conexões dos jogadores pelo websocket
wss.on('connection', (ws) => {
    console.log('Novo jogador conectado!');
    const playerId = Date.now().toString();

    //add no estado do game o novo jogador
    gameState.players[playerId] = {
        x: 400,
        y: 300,
        color: `hsl(${Math.random() * 360}, 70%, 50%)`
    };

    //cria id pro jogador e envia pro cliente
    ws.send(JSON.stringify({
        type: 'init',
        playerId: playerId
    }));
    broadcastGameState();

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            
            if (data.type === 'move') {
                if (gameState.players[playerId]) {
                    gameState.players[playerId].x = data.x;
                    gameState.players[playerId].y = data.y;
                    
                    // Verificar colisões com moedas
                    digerirMoeda(playerId, data);
                    
                    broadcastGameState();
                }
            }
        } catch (error) {
            console.error('Erro ao processar mensagem:', error);
        }
    });

    //encerrando as pontuações do jogador q fecha a aba (desconecta)
    ws.on('close', () => {
        console.log('Jogador desconectado');
        delete gameState.players[playerId];
        delete gameState.scores[playerId];
        broadcastGameState();
    });
});

server.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
});