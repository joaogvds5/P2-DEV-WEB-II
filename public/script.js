// Conectar ao WebSocket
const ws = new WebSocket(`ws://${window.location.host}`);

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
let playerId = null;
let gameData = {
    coins: [],
    players: {},
    scores: {}
};
let myPosition = { x: 400, y: 300 };
let keys = {};

const playersCountEl = document.getElementById('playersCount');
const myScoreEl = document.getElementById('myScore');
const playersListEl = document.getElementById('playersList');

//eventos de teclado
document.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    movePlayer();
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});

// Movimento do jogador
function movePlayer() {
    const speed = 5;
    let dx = 0, dy = 0;
    
    if (keys['ArrowUp'] || keys['w']) dy = -speed;
    if (keys['ArrowDown'] || keys['s']) dy = speed;
    if (keys['ArrowLeft'] || keys['a']) dx = -speed;
    if (keys['ArrowRight'] || keys['d']) dx = speed;
    
    if (dx !== 0 || dy !== 0) {
        myPosition.x = Math.max(20, Math.min(780, myPosition.x + dx));
        myPosition.y = Math.max(20, Math.min(580, myPosition.y + dy));
        
        //envia ao servidor nova posicao
        ws.send(JSON.stringify({
            type: 'move',
            x: myPosition.x,
            y: myPosition.y
        }));
    }
}

// Loop de movimento contínuo
function gameLoop() {
    movePlayer();
    requestAnimationFrame(gameLoop);
}

//recebe mensagem do servidor
ws.onmessage = (event) => {
    try {
        const data = JSON.parse(event.data);
        
        if (data.type === 'init') {
            playerId = data.playerId;
            console.log('Conectado com ID:', playerId);
        }
        
        if (data.type === 'gameState') {
            gameData.coins = data.coins;
            gameData.players = data.players;
            gameData.scores = data.scores;
            
            updateUI();
            draw();
        }
    } catch (error) {
        console.error('Erro ao processar mensagem:', error);
    }
};

//atualiza interface
function updateUI() {
    const playerCount = Object.keys(gameData.players).length;
    playersCountEl.textContent = `Jogadores: ${playerCount}`;
    
    //atualiza pontos do jogador
    if (playerId && gameData.scores[playerId] !== undefined) {
        myScoreEl.textContent = `Sua Pontuação: ${gameData.scores[playerId]}`;
    }
    
    //atualiza placar
    const sortedPlayers = Object.entries(gameData.scores)
        .sort((a, b) => b[1] - a[1]);
    
    playersListEl.innerHTML = sortedPlayers.map(([id, score]) => {
        const player = gameData.players[id];
        const color = player ? player.color : '#666';
        const isYou = id === playerId;
        return `<div class="player-score ${isYou ? 'you' : ''}" style="background: ${color}">
            ${isYou ? '👤 ' : ''}${score} pts
        </div>`;
    }).join('');
}

// Desenhar o jogo
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 1;
    for (let i = 0; i < canvas.width; i += 50) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, canvas.height);
        ctx.stroke();
    }
    for (let i = 0; i < canvas.height; i += 50) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(canvas.width, i);
        ctx.stroke();
    }
    
    // Desenhar moedas
    gameData.coins.forEach(coin => {
        ctx.beginPath();
        ctx.arc(coin.x, coin.y, 15, 0, Math.PI * 2);
        
        // Gradiente para dar efeito 3D
        const gradient = ctx.createRadialGradient(
            coin.x - 5, coin.y - 5, 5,
            coin.x, coin.y, 15
        );
        gradient.addColorStop(0, '#ffd700');
        gradient.addColorStop(0.7, '#f0a500');
        gradient.addColorStop(1, '#c47b00');
        
        ctx.fillStyle = gradient;
        ctx.fill();
        ctx.strokeStyle = '#b8860b';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // Brilho
        ctx.beginPath();
        ctx.arc(coin.x - 4, coin.y - 4, 4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fill();
        
        // Texto $
        ctx.fillStyle = '#b8860b';
        ctx.font = 'bold 12px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', coin.x, coin.y);
    });
    
    // Desenhar jogadores
    Object.entries(gameData.players).forEach(([id, player]) => {
        const isMe = id === playerId;
        
        // Desenhar corpo do jogador
        ctx.beginPath();
        ctx.arc(player.x, player.y, 20, 0, Math.PI * 2);
        
        const gradient = ctx.createRadialGradient(
            player.x - 8, player.y - 8, 5,
            player.x, player.y, 20
        );
        gradient.addColorStop(0, '#ffffff');
        gradient.addColorStop(0.3, player.color);
        gradient.addColorStop(1, '#333333');
        
        ctx.fillStyle = gradient;
        ctx.fill();
        ctx.strokeStyle = isMe ? '#ffd700' : '#333';
        ctx.lineWidth = isMe ? 4 : 2;
        ctx.stroke();
        
        // Olhos
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(player.x - 8, player.y - 8, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(player.x + 8, player.y - 8, 6, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#333';
        ctx.beginPath();
        ctx.arc(player.x - 6, player.y - 6, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(player.x + 10, player.y - 6, 3, 0, Math.PI * 2);
        ctx.fill();
        
        // Nome do jogador
        ctx.fillStyle = '#333';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(isMe ? 'Você' : `Jogador ${id.slice(-4)}`, player.x, player.y - 30);
        
        // Pontuação acima do jogador
        if (gameData.scores[id] !== undefined) {
            ctx.fillStyle = '#ffd700';
            ctx.font = 'bold 14px Arial';
            ctx.textBaseline = 'bottom';
            ctx.fillText(`⭐ ${gameData.scores[id]}`, player.x, player.y - 45);
        }
    });
}

// Conexão perdida
ws.onclose = () => {
    alert('Conexão perdida! Recarregue a página para tentar novamente.');
};

// Erro na conexão
ws.onerror = (error) => {
    console.error('Erro WebSocket:', error);
};

// Iniciar loop do jogo
gameLoop();