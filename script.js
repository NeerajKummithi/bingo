
// ============================================
// 1. SUPABASE CONFIGURATION
// ============================================

const SUPABASE_URL = "https://eujtcgtthzmzinymlcwo.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
    "sb_publishable_AHoF23smy0jD90KYRB_YLA_1jY2bCZa";

const supabaseClient = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

console.log("Supabase client initialized!");


// ============================================
// 2. HTML ELEMENTS
// ============================================

const playerBoard = document.getElementById("player-board");
const computerBoard = document.getElementById("computer-board");

const playerScore = document.getElementById("player-score");
const computerScore = document.getElementById("computer-score");

const turnMessage = document.getElementById("turn-message");
const gameStatus = document.getElementById("game-status");

const newGameButton = document.getElementById("new-game");
const bingoLetters = document.querySelectorAll("#player-bingo span");

const mainMenu = document.getElementById("main-menu");
const guestSection = document.getElementById("guest-section");
const roomSection = document.getElementById("room-section");
const lobbySection = document.getElementById("lobby-section");
const gameSection = document.getElementById("game-section");

const computerModeBtn = document.getElementById("computer-mode-btn");
const multiplayerModeBtn = document.getElementById("multiplayer-mode-btn");

const usernameInput = document.getElementById("username-input");
const guestContinueBtn = document.getElementById("guest-continue-btn");

const backToMenuBtn = document.getElementById("back-to-menu-btn");
const backToGuestBtn = document.getElementById("back-to-guest-btn");

const createRoomBtn = document.getElementById("create-room-btn");
const joinRoomBtn = document.getElementById("join-room-btn");
const roomCodeInput = document.getElementById("room-code-input");

const welcomePlayer = document.getElementById("welcome-player");
const displayRoomCode = document.getElementById("display-room-code");
const lobbyStatus = document.getElementById("lobby-status");
const lobbyPlayers = document.getElementById("lobby-players");

const copyRoomCodeBtn = document.getElementById("copy-room-code-btn");
const leaveRoomBtn = document.getElementById("leave-room-btn");
const gameMenuBtn = document.getElementById("game-menu-btn");

const playerName = document.getElementById("player-name");
const opponentName = document.getElementById("opponent-name");

const yourBoardHeading = document.getElementById("your-board-heading");
const opponentBoardHeading = document.getElementById("opponent-board-heading");

const appMessage = document.getElementById("app-message");


// ============================================
// 3. APPLICATION STATE
// ============================================

let currentUsername = "";
let currentUserId = "";

let currentMode = "";

let currentRoomId = null;
let currentRoomCode = "";
let currentPlayerId = null;

let opponentPlayer = null;
let roomSubscription = null;
let roomRefreshTimer = null;

let multiplayerRoom = null;
let multiplayerPlayers = [];


// ============================================
// 4. HIDE OPPONENT BOARD
// ============================================

function hideOpponentBoard() {

    const opponentBoardSection =
        opponentBoardHeading.closest(".board-section");

    if (opponentBoardSection) {

        opponentBoardSection.style.setProperty(
            "display",
            "none",
            "important"
        );

    }
}


// ============================================
// 5. SCREEN NAVIGATION
// ============================================

function showScreen(screen) {

    mainMenu.hidden = true;
    guestSection.hidden = true;
    roomSection.hidden = true;
    lobbySection.hidden = true;
    gameSection.hidden = true;

    screen.hidden = false;

    appMessage.textContent = "";

}

function showMainMenu() {

    currentMode = "";

    showScreen(mainMenu);

}


// ============================================
// 6. RANDOM BINGO BOARD
// ============================================

function generateBoard() {

    let numbers = [];

    for (let i = 1; i <= 25; i++) {
        numbers.push(i);
    }

    for (let i = numbers.length - 1; i > 0; i--) {

        const j = Math.floor(Math.random() * (i + 1));

        [numbers[i], numbers[j]] = [numbers[j], numbers[i]];

    }

    return numbers;

}


// ============================================
// 7. GUEST AUTHENTICATION
// ============================================

async function ensureGuestLogin() {

    const {
        data: { session },
        error: sessionError
    } = await supabaseClient.auth.getSession();

    if (sessionError) {
        throw sessionError;
    }

    if (session) {

        currentUserId = session.user.id;

        console.log("Guest already logged in:", currentUserId);

        return;

    }

    const { data, error } =
        await supabaseClient.auth.signInAnonymously();

    if (error) {
        throw error;
    }

    currentUserId = data.user.id;

    console.log("Guest login successful:", currentUserId);

}


// ============================================
// 8. MAIN MENU BUTTONS
// ============================================

computerModeBtn.addEventListener("click", () => {

    currentMode = "computer";

    startGame();

    showScreen(gameSection);

    playerName.textContent = "You";
    opponentName.textContent = "Computer";

    yourBoardHeading.textContent = "Your Board";
    opponentBoardHeading.textContent = "Computer Board";

    hideOpponentBoard();

});


multiplayerModeBtn.addEventListener("click", () => {

    currentMode = "multiplayer";

    showScreen(guestSection);

});


backToMenuBtn.addEventListener("click", showMainMenu);


backToGuestBtn.addEventListener("click", () => {

    showScreen(guestSection);

});


// ============================================
// 9. GUEST USERNAME
// ============================================

guestContinueBtn.addEventListener("click", async () => {

    const username = usernameInput.value.trim();

    if (!username) {

        appMessage.textContent = "Please enter a username.";

        return;

    }

    if (username.length < 3) {

        appMessage.textContent =
            "Username must have at least 3 characters.";

        return;

    }

    guestContinueBtn.disabled = true;

    try {

        await ensureGuestLogin();

        currentUsername = username;

        welcomePlayer.textContent =
            "Welcome, " + currentUsername + "!";

        showScreen(roomSection);

    } catch (error) {

        console.error(error);

        appMessage.textContent =
            "Guest login failed: " + error.message;

    } finally {

        guestContinueBtn.disabled = false;

    }

});


// ============================================
// 10. GET ROOM ID FROM RPC RESPONSE
// ============================================

function extractRoomId(data) {

    if (typeof data === "string") {
        return data;
    }

    if (Array.isArray(data) && data.length > 0) {
        return extractRoomId(data[0]);
    }

    if (data && typeof data === "object") {

        return data.room_id || data.id || null;

    }

    return null;

}


// ============================================
// 11. CREATE MULTIPLAYER ROOM
// ============================================

createRoomBtn.addEventListener("click", createRoom);


async function createRoom() {

    createRoomBtn.disabled = true;

    try {

        await ensureGuestLogin();

        const board = generateBoard();

        const { data, error } = await supabaseClient.rpc(
            "create_bingo_room",
            {
                p_username: currentUsername,
                p_board: board
            }
        );

        if (error) {
            throw error;
        }

        currentRoomId = extractRoomId(data);

        if (!currentRoomId) {

            throw new Error(
                "Room was created, but its ID was not returned. Check the RPC return type."
            );

        }

        currentMode = "multiplayer";

        await openRoom();

        console.log("Room created:", currentRoomId);

    } catch (error) {

        console.error(error);

        appMessage.textContent =
            "Could not create room: " + error.message;

    } finally {

        createRoomBtn.disabled = false;

    }

}


// ============================================
// 12. JOIN MULTIPLAYER ROOM
// ============================================

joinRoomBtn.addEventListener("click", joinRoom);


async function joinRoom() {

    const roomCode = roomCodeInput.value.trim().toUpperCase();

    if (roomCode.length !== 6) {

        appMessage.textContent =
            "Enter a valid 6-character room code.";

        return;

    }

    joinRoomBtn.disabled = true;

    try {

        await ensureGuestLogin();

        const board = generateBoard();

        const { data, error } = await supabaseClient.rpc(
            "join_bingo_room",
            {
                p_room_code: roomCode,
                p_username: currentUsername,
                p_board: board
            }
        );

        if (error) {
            throw error;
        }

        currentRoomId = extractRoomId(data);

        if (!currentRoomId) {

            throw new Error(
                "Room was joined, but its ID was not returned. Check the RPC return type."
            );

        }

        currentMode = "multiplayer";

        await openRoom();

        console.log("Joined room:", currentRoomId);

    } catch (error) {

        console.error(error);

        appMessage.textContent =
            "Could not join room: " + error.message;

    } finally {

        joinRoomBtn.disabled = false;

    }

}


// ============================================
// 13. OPEN ROOM AND LOAD DATA
// ============================================

async function openRoom() {

    showScreen(lobbySection);

    displayRoomCode.textContent = "Loading...";

    const { data: player, error: playerError } =
        await supabaseClient
            .from("bingo_players")
            .select("*")
            .eq("room_id", currentRoomId)
            .eq("user_id", currentUserId)
            .single();

    if (playerError) throw playerError;

    currentPlayerId = player.id;

    const { data: room, error: roomError } =
        await supabaseClient
            .from("bingo_rooms")
            .select("*")
            .eq("id", currentRoomId)
            .single();

    if (roomError) throw roomError;

    currentRoomCode = room.room_code;

    displayRoomCode.textContent = currentRoomCode;

    // Subscribe before refreshing
    subscribeToRoom();

    // Get the latest room information
    await refreshRoom();

    // Automatic backup refresh every 2 seconds
    clearInterval(roomRefreshTimer);

    roomRefreshTimer = setInterval(() => {
        refreshRoom();
    }, 2000);

}


// ============================================
// 14. REFRESH ROOM DATA
// ============================================

async function refreshRoom() {

    if (!currentRoomId) return;

    const { data: room, error: roomError } =
        await supabaseClient
            .from("bingo_rooms")
            .select("*")
            .eq("id", currentRoomId)
            .single();

    if (roomError) {

        console.error(roomError);

        return;

    }

    const { data: players, error: playersError } =
        await supabaseClient
            .from("bingo_players")
            .select("*")
            .eq("room_id", currentRoomId)
            .order("joined_at");

    if (playersError) {

        console.error(playersError);

        return;

    }

    multiplayerRoom = room;

    multiplayerPlayers = players;

    const me = players.find(
        player => player.id === currentPlayerId
    );

    opponentPlayer = players.find(
        player => player.id !== currentPlayerId
    ) || null;

    if (!me) return;

    updateLobby(players);

    if (room.status === "playing" || room.status === "finished") {

        startMultiplayerDisplay();

        updateMultiplayerGame(room, players, me);

    } else {

        showScreen(lobbySection);

    }

}


// ============================================
// 15. UPDATE LOBBY
// ============================================

function updateLobby(players) {

    lobbyPlayers.innerHTML = "";

    players.forEach(player => {

        const playerElement = document.createElement("p");

        playerElement.textContent =
            player.username +
            (player.id === currentPlayerId ? " (You)" : "");

        lobbyPlayers.appendChild(playerElement);

    });

    if (players.length < 2) {

        lobbyStatus.textContent =
            "Waiting for another player...";

    } else {

        lobbyStatus.textContent =
            "Both players joined! Starting game...";

    }

}


// ============================================
// 16. REALTIME SUBSCRIPTION
// ============================================

function subscribeToRoom() {

    if (roomSubscription) {

        supabaseClient.removeChannel(roomSubscription);

    }

    roomSubscription = supabaseClient
        .channel("bingo-room-" + currentRoomId)

        .on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: "bingo_rooms",
                filter: "id=eq." + currentRoomId
            },
            () => {
                refreshRoom();
            }
        )

        .on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: "bingo_players",
                filter: "room_id=eq." + currentRoomId
            },
            () => {
                refreshRoom();
            }
        )

        .subscribe((status) => {

            console.log("Realtime status:", status);

            if (status === "CHANNEL_ERROR") {

                appMessage.textContent =
                    "Realtime connection error. Check your Supabase settings.";

            }

        });

}


// ============================================
// 17. START MULTIPLAYER DISPLAY
// ============================================

function startMultiplayerDisplay() {

    // Hide the complete opponent board section
    hideOpponentBoard();

    showScreen(gameSection);

    playerName.textContent = currentUsername;

    opponentName.textContent =
        opponentPlayer ? opponentPlayer.username : "Opponent";

    yourBoardHeading.textContent = "Your Board";

    opponentBoardHeading.textContent =
        opponentPlayer
            ? opponentPlayer.username + "'s Board"
            : "Opponent Board";

}


// ============================================
// 18. UPDATE MULTIPLAYER GAME
// ============================================

function updateMultiplayerGame(room, players, me) {

    const selectedNumbers = new Set(
        room.selected_numbers || []
    );

    const opponent = players.find(
        player => player.id !== currentPlayerId
    );

    playerScore.textContent =
        "Bingo: " + me.bingo_count;

    computerScore.textContent =
        "Bingo: " + (opponent ? opponent.bingo_count : 0);

    renderMultiplayerBoard(
        playerBoard,
        me.board,
        selectedNumbers,
        true
    );

    renderMultiplayerBoard(
        computerBoard,
        opponent ? opponent.board : [],
        selectedNumbers,
        false
    );

    updateBingoLettersForMultiplayer(me.bingo_count);

    if (room.status === "finished") {

        gameOver = true;

        turnMessage.textContent =
            room.winner === currentPlayerId
                ? "You Win! 🎉"
                : room.winner
                    ? "You Lost!"
                    : "Game Over!";

        gameStatus.textContent = "Game finished.";

        return;

    }

    gameOver = false;

    if (room.status !== "playing") {

        turnMessage.textContent = "Waiting for player";

        gameStatus.textContent =
            "Waiting for another player to join.";

        return;

    }

    if (room.current_turn === currentPlayerId) {

        turnMessage.textContent = "Your Turn";

        gameStatus.textContent =
            "Select a number from your board.";

    } else {

        turnMessage.textContent =
            opponent ? opponent.username + "'s Turn" : "Opponent's Turn";

        gameStatus.textContent =
            "Waiting for your opponent...";

    }

}


// ============================================
// 19. MULTIPLAYER BOARD RENDERING
// ============================================

function renderMultiplayerBoard(
    boardElement,
    numbers,
    selectedNumbers,
    isPlayer
) {

    boardElement.innerHTML = "";

    numbers.forEach(number => {

        const cell = document.createElement("div");

        cell.classList.add("bingo-cell");

        cell.textContent = number;

        cell.dataset.number = number;

        if (selectedNumbers.has(number)) {
            cell.classList.add("selected");
        }

        if (
            isPlayer &&
            multiplayerRoom &&
            multiplayerRoom.status === "playing"
        ) {

            cell.addEventListener("click", () => {
                multiplayerSelectNumber(number);
            });

        }

        boardElement.appendChild(cell);

    });

}


// ============================================
// 20. SELECT NUMBER IN MULTIPLAYER
// ============================================

async function multiplayerSelectNumber(number) {

    if (gameOver || !multiplayerRoom) return;

    if (multiplayerRoom.current_turn !== currentPlayerId) {
        return;
    }

    if (
        (multiplayerRoom.selected_numbers || []).includes(number)
    ) {

        gameStatus.textContent =
            "This number has already been selected.";

        return;

    }

    gameStatus.textContent = "Submitting your move...";

    try {

        const { error } = await supabaseClient.rpc(
            "select_bingo_number",
            {
                p_room_id: currentRoomId,
                p_number: number
            }
        );

        if (error) {
            throw error;
        }

        await refreshRoom();

    } catch (error) {

        console.error(error);

        gameStatus.textContent =
            "Move failed: " + error.message;

        await refreshRoom();

    }

}


// ============================================
// 21. MULTIPLAYER BINGO LETTERS
// ============================================

function updateBingoLettersForMultiplayer(lines) {

    bingoLetters.forEach((letter, index) => {

        letter.classList.toggle(
            "completed",
            index < lines
        );

    });

}


// ============================================
// 22. COMPUTER MODE VARIABLES
// ============================================

let playerNumbers = [];
let computerNumbers = [];

let selectedNumbers = new Set();

let playerLines = 0;
let computerLines = 0;

let playerTurn = true;
let gameOver = false;
let computerTimer = null;


// ============================================
// 23. COMPUTER MODE BOARD
// ============================================

function createBoard(boardElement, numbers, isPlayer) {

    boardElement.innerHTML = "";

    numbers.forEach(number => {

        const cell = document.createElement("div");

        cell.classList.add("bingo-cell");

        cell.textContent = number;

        cell.dataset.number = number;

        if (selectedNumbers.has(number)) {
            cell.classList.add("selected");
        }

        if (isPlayer) {

            cell.addEventListener("click", () => {
                playerSelectNumber(number);
            });

        }

        boardElement.appendChild(cell);

    });

}


function updateBoards() {

    document.qu            .from("bingo_rooms")
            .select("*")
            .eq("id", currentRoomId)
            .single();

    if (roomError) throw roomError;

    currentRoomCode = room.room_code;
    displayRoomCode.textContent = currentRoomCode;

    // Subscribe before refreshing
    subscribeToRoom();

    // Get the latest room information
    await refreshRoom();

    // Automatic backup refresh every 2 seconds
    clearInterval(roomRefreshTimer);

    roomRefreshTimer = setInterval(() => {
        refreshRoom();
    }, 2000);
}


// ============================================
// 13. REFRESH ROOM DATA
// ============================================

async function refreshRoom() {

    if (!currentRoomId) return;

    const { data: room, error: roomError } =
        await supabaseClient
            .from("bingo_rooms")
            .select("*")
            .eq("id", currentRoomId)
            .single();

    if (roomError) {
        console.error(roomError);
        return;
    }

    const { data: players, error: playersError } =
        await supabaseClient
            .from("bingo_players")
            .select("*")
            .eq("room_id", currentRoomId)
            .order("joined_at");

    if (playersError) {
        console.error(playersError);
        return;
    }

    multiplayerRoom = room;
    multiplayerPlayers = players;

    const me = players.find(
        player => player.id === currentPlayerId
    );

    opponentPlayer = players.find(
        player => player.id !== currentPlayerId
    ) || null;

    if (!me) return;

    updateLobby(players);

    if (room.status === "playing" || room.status === "finished") {

        startMultiplayerDisplay();

        updateMultiplayerGame(room, players, me);

    } else {

        showScreen(lobbySection);
    }
}


// ============================================
// 14. UPDATE LOBBY
// ============================================

function updateLobby(players) {

    lobbyPlayers.innerHTML = "";

    players.forEach(player => {

        const playerElement = document.createElement("p");

        playerElement.textContent =
            player.username +
            (player.id === currentPlayerId ? " (You)" : "");

        lobbyPlayers.appendChild(playerElement);
    });

    if (players.length < 2) {

        lobbyStatus.textContent =
            "Waiting for another player...";

    } else {

        lobbyStatus.textContent =
            "Both players joined! Starting game...";
    }
}


// ============================================
// 15. REALTIME SUBSCRIPTION
// ============================================

function subscribeToRoom() {

    if (roomSubscription) {
        supabaseClient.removeChannel(roomSubscription);
    }

    roomSubscription = supabaseClient
        .channel("bingo-room-" + currentRoomId)

        .on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: "bingo_rooms",
                filter: "id=eq." + currentRoomId
            },
            () => {
                refreshRoom();
            }
        )

        .on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: "bingo_players",
                filter: "room_id=eq." + currentRoomId
            },
            () => {
                refreshRoom();
            }
        )

        .subscribe((status) => {

            console.log("Realtime status:", status);

            if (status === "CHANNEL_ERROR") {
                appMessage.textContent =
                    "Realtime connection error. Check your Supabase settings.";
            }
        });
}


// ============================================
// 16. START MULTIPLAYER DISPLAY
// ============================================

function startMultiplayerDisplay() {

    computerBoard.style.display = "none";
opponentBoardHeading.style.display = "none";

    showScreen(gameSection);

    playerName.textContent = currentUsername;

    opponentName.textContent =
        opponentPlayer ? opponentPlayer.username : "Opponent";

    yourBoardHeading.textContent = "Your Board";

    opponentBoardHeading.textContent =
        opponentPlayer ? opponentPlayer.username + "'s Board" : "Opponent Board";
}


// ============================================
// 17. UPDATE MULTIPLAYER GAME
// ============================================

function updateMultiplayerGame(room, players, me) {

    const selectedNumbers = new Set(
        room.selected_numbers || []
    );

    const opponent = players.find(
        player => player.id !== currentPlayerId
    );

    playerScore.textContent =
        "Bingo: " + me.bingo_count;

    computerScore.textContent =
        "Bingo: " + (opponent ? opponent.bingo_count : 0);

    renderMultiplayerBoard(
        playerBoard,
        me.board,
        selectedNumbers,
        true
    );

    renderMultiplayerBoard(
        computerBoard,
        opponent ? opponent.board : [],
        selectedNumbers,
        false
    );

    updateBingoLettersForMultiplayer(me.bingo_count);

    if (room.status === "finished") {

        gameOver = true;

        turnMessage.textContent =
            room.winner === currentPlayerId
                ? "You Win! 🎉"
                : room.winner
                    ? "You Lost!"
                    : "Game Over!";

        gameStatus.textContent = "Game finished.";

        return;
    }

    gameOver = false;

    if (room.status !== "playing") {

        turnMessage.textContent = "Waiting for player";

        gameStatus.textContent =
            "Waiting for another player to join.";

        return;
    }

    if (room.current_turn === currentPlayerId) {

        turnMessage.textContent = "Your Turn";

        gameStatus.textContent =
            "Select a number from your board.";

    } else {

        turnMessage.textContent =
            opponent ? opponent.username + "'s Turn" : "Opponent's Turn";

        gameStatus.textContent =
            "Waiting for your opponent...";
    }
}


// ============================================
// 18. MULTIPLAYER BOARD RENDERING
// ============================================

function renderMultiplayerBoard(
    boardElement,
    numbers,
    selectedNumbers,
    isPlayer
) {

    boardElement.innerHTML = "";

    numbers.forEach(number => {

        const cell = document.createElement("div");

        cell.classList.add("bingo-cell");

        cell.textContent = number;

        cell.dataset.number = number;

        if (selectedNumbers.has(number)) {
            cell.classList.add("selected");
        }

        if (
            isPlayer &&
            multiplayerRoom &&
            multiplayerRoom.status === "playing"
        ) {

            cell.addEventListener("click", () => {
                multiplayerSelectNumber(number);
            });
        }

        boardElement.appendChild(cell);
    });
}


// ============================================
// 19. SELECT NUMBER IN MULTIPLAYER
// ============================================

async function multiplayerSelectNumber(number) {

    if (gameOver || !multiplayerRoom) return;

    if (multiplayerRoom.current_turn !== currentPlayerId) {
        return;
    }

    if (
        (multiplayerRoom.selected_numbers || []).includes(number)
    ) {

        gameStatus.textContent =
            "This number has already been selected.";

        return;
    }

    gameStatus.textContent = "Submitting your move...";

    try {

        const { error } = await supabaseClient.rpc(
            "select_bingo_number",
            {
                p_room_id: currentRoomId,
                p_number: number
            }
        );

        if (error) {
            throw error;
        }

        await refreshRoom();

    } catch (error) {

        console.error(error);

        gameStatus.textContent =
            "Move failed: " + error.message;

        await refreshRoom();
    }
}


// ============================================
// 20. MULTIPLAYER BINGO LETTERS
// ============================================

function updateBingoLettersForMultiplayer(lines) {

    bingoLetters.forEach((letter, index) => {

        letter.classList.toggle(
            "completed",
            index < lines
        );
    });
}


// ============================================
// 21. COMPUTER MODE VARIABLES
// ============================================

let playerNumbers = [];
let computerNumbers = [];

let selectedNumbers = new Set();

let playerLines = 0;
let computerLines = 0;

let playerTurn = true;
let gameOver = false;
let computerTimer = null;


// ============================================
// 22. COMPUTER MODE BOARD
// ============================================

function createBoard(boardElement, numbers, isPlayer) {

    boardElement.innerHTML = "";

    numbers.forEach(number => {

        const cell = document.createElement("div");

        cell.classList.add("bingo-cell");

        cell.textContent = number;

        cell.dataset.number = number;

        if (selectedNumbers.has(number)) {
            cell.classList.add("selected");
        }

        if (isPlayer) {

            cell.addEventListener("click", () => {
                playerSelectNumber(number);
            });
        }

        boardElement.appendChild(cell);
    });
}


function updateBoards() {

    document.querySelectorAll(".bingo-cell").forEach(cell => {

        const number = Number(cell.dataset.number);

        cell.classList.toggle(
            "selected",
            selectedNumbers.has(number)
        );
    });
}


// ============================================
// 23. COMPUTER MODE PLAYER MOVE
// ============================================

function playerSelectNumber(number) {

    if (gameOver || !playerTurn) return;

    if (selectedNumbers.has(number)) {

        gameStatus.textContent =
            "Number already selected!";

        return;
    }

    selectedNumbers.add(number);

    playerTurn = false;

    updateBoards();

    checkScores();

    if (gameOver) return;

    turnMessage.textContent = "Computer's Turn";

    gameStatus.textContent =
        "Computer is selecting a number...";

    computerTimer = setTimeout(computerTurn, 1000);
}


// ============================================
// 24. COMPUTER MOVE
// ============================================

function computerTurn() {

    if (gameOver) return;

    let availableNumbers = [];

    for (let i = 1; i <= 25; i++) {

        if (!selectedNumbers.has(i)) {
            availableNumbers.push(i);
        }
    }

    if (availableNumbers.length === 0) {

        endGame("It's a Draw!");

        return;
    }

    const randomIndex = Math.floor(
        Math.random() * availableNumbers.length
    );

    const chosenNumber = availableNumbers[randomIndex];

    selectedNumbers.add(chosenNumber);

    updateBoards();

    checkScores();

    if (gameOver) return;

    playerTurn = true;

    turnMessage.textContent = "Your Turn";

    gameStatus.textContent =
        "Computer selected " + chosenNumber +
        ". Select your number!";
}


// ============================================
// 25. COUNT BINGO LINES
// ============================================

function countBingoLines(board) {

    let lines = 0;

    // Rows
    for (let row = 0; row < 5; row++) {

        let complete = true;

        for (let col = 0; col < 5; col++) {

            if (!selectedNumbers.has(board[row * 5 + col])) {
                complete = false;
                break;
            }
        }

        if (complete) lines++;
    }

    // Columns
    for (let col = 0; col < 5; col++) {

        let complete = true;

        for (let row = 0; row < 5; row++) {

            if (!selectedNumbers.has(board[row * 5 + col])) {
                complete = false;
                break;
            }
        }

        if (complete) lines++;
    }

    // Main diagonal
    let diagonal1 = true;

    for (let i = 0; i < 5; i++) {

        if (!selectedNumbers.has(board[i * 5 + i])) {
            diagonal1 = false;
            break;
        }
    }

    if (diagonal1) lines++;

    // Other diagonal
    let diagonal2 = true;

    for (let i = 0; i < 5; i++) {

        if (!selectedNumbers.has(board[i * 5 + (4 - i)])) {
            diagonal2 = false;
            break;
        }
    }

    if (diagonal2) lines++;

    return lines;
}


// ============================================
// 26. COMPUTER MODE SCORE
// ============================================

function checkScores() {

    playerLines = countBingoLines(playerNumbers);

    computerLines = countBingoLines(computerNumbers);

    playerScore.textContent = "Bingo: " + playerLines;

    computerScore.textContent = "Bingo: " + computerLines;

    updateBingoLettersForMultiplayer(playerLines);

    if (playerLines >= 5 && computerLines >= 5) {

        endGame("It's a Draw!");

    } else if (playerLines >= 5) {

        endGame("You Win! 🎉");

    } else if (computerLines >= 5) {

        endGame("Computer Wins!");

    }
}


// ============================================
// 27. COMPUTER MODE END GAME
// ============================================

function endGame(message) {

    gameOver = true;

    playerTurn = false;

    clearTimeout(computerTimer);

    turnMessage.textContent = message;

    gameStatus.textContent =
        "Game Over! Start a new game to play again.";
}


// ============================================
// 28. START COMPUTER GAME
// ============================================

function startGame() {
computerBoard.style.display = "none";
opponentBoardHeading.style.display = "none";
    clearTimeout(computerTimer);

    selectedNumbers.clear();

    playerNumbers = generateBoard();

    computerNumbers = generateBoard();

    playerLines = 0;

    computerLines = 0;

    playerTurn = true;

    gameOver = false;

    playerScore.textContent = "Bingo: 0";

    computerScore.textContent = "Bingo: 0";

    turnMessage.textContent = "Your Turn";

    gameStatus.textContent = "Select a number";

    updateBingoLettersForMultiplayer(0);

    createBoard(playerBoard, playerNumbers, true);

    createBoard(computerBoard, computerNumbers, false);
}


// ============================================
// 29. NEW GAME BUTTON
// ============================================

newGameButton.addEventListener("click", () => {

    if (currentMode === "computer") {

        startGame();

    } else {

        gameStatus.textContent =
            "Online games cannot be restarted from here.";
    }
});


// ============================================
// 30. COPY ROOM CODE
// ============================================

copyRoomCodeBtn.addEventListener("click", async () => {

    try {

        await navigator.clipboard.writeText(currentRoomCode);

        appMessage.textContent = "Room code copied!";

    } catch (error) {

        appMessage.textContent =
            "Copy failed. Please copy the code manually.";
    }
});


// ============================================
// 31. LEAVE ROOM
// ============================================

async function leaveRoom() {
    clearInterval(roomRefreshTimer);
roomRefreshTimer = null;

    if (roomSubscription) {

        await supabaseClient.removeChannel(roomSubscription);

        roomSubscription = null;
    }

    currentRoomId = null;

    currentRoomCode = "";

    currentPlayerId = null;

    multiplayerRoom = null;

    multiplayerPlayers = [];

    opponentPlayer = null;

    showScreen(roomSection);
}

leaveRoomBtn.addEventListener("click", leaveRoom);


// ============================================
// 32. GAME MENU BUTTON
// ============================================

gameMenuBtn.addEventListener("click", async () => {

    if (currentMode === "multiplayer") {

        await leaveRoom();

    } else {

        showMainMenu();
    }
});


// ============================================
// 33. ROOM CODE INPUT
// ============================================

roomCodeInput.addEventListener("input", () => {

    roomCodeInput.value = roomCodeInput.value
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 6);
});


// ============================================
// 34. INITIAL SCREEN
// ============================================

showMainMenu();

console.log("Bingo application initialized!");
