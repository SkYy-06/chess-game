const socket = io();
const boardElement = document.getElementById("board");
const moveListElement = document.getElementById("moveList");
const boardWrapper = document.getElementById("chessWrapper"); // for flipping container

let chess = new Chess();
let playerRole = null; // 'w', 'b', or null for spectator
let moveHistory = [];

// Map chess pieces to unicode symbols (white uppercase, black lowercase)
function getPieceUnicode(piece) {
  const map = {
    p: "♟", r: "♜", n: "♞", b: "♝", q: "♛", k: "♚",
    P: "♙", R: "♖", N: "♘", B: "♗", Q: "♕", K: "♔",
  };
  const key = piece.color === "w" ? piece.type.toUpperCase() : piece.type;
  return map[key] || "";
}

// Render the board
function renderBoard() {
  if (!boardElement) return;
  boardElement.innerHTML = "";

  const board = chess.board();
  board.forEach((row, rowIndex) => {
    row.forEach((square, colIndex) => {
      const sq = document.createElement("div");
      sq.classList.add("square", (rowIndex + colIndex) % 2 === 0 ? "light" : "dark");
      sq.dataset.row = rowIndex;
      sq.dataset.col = colIndex;

      if (square) {
        const p = document.createElement("div");
        p.classList.add("piece");
        p.textContent = getPieceUnicode(square);

        const isMyTurn = chess.turn() === square.color;
        p.draggable = playerRole === square.color && isMyTurn;
         if (square.color === "w") {
           p.classList.add("white-piece");
         } else {
           p.classList.add("black-piece");
         }

        p.addEventListener("dragstart", (e) => {
          if (!p.draggable) {
            e.preventDefault();
            return;
          }
          e.dataTransfer.setData("from", JSON.stringify({ row: rowIndex, col: colIndex }));
        });

        sq.appendChild(p);
      }

      sq.addEventListener("dragover", (e) => e.preventDefault());
      sq.addEventListener("drop", (e) => {
        e.preventDefault();
        try {
          const from = JSON.parse(e.dataTransfer.getData("from"));
          const to = { row: rowIndex, col: colIndex };
          handleMove(from, to);
        } catch (err) {
          // Ignore invalid data
          console.log(err)
        }
      });

      boardElement.appendChild(sq);
    });
  });

  // Flip the board container, not only the inner chessboard
 if (playerRole === "b") {
   if (boardWrapper) boardWrapper.classList.add("flipped");
 } else {
   if (boardWrapper) boardWrapper.classList.remove("flipped");
 }
}

// Handle move locally and emit it
function handleMove(source, target) {
  const move = {
    from: `${String.fromCharCode(97 + source.col)}${8 - source.row}`,
    to: `${String.fromCharCode(97 + target.col)}${8 - target.row}`,
    promotion: "q",
  };
  const result = chess.move(move);
  if (result) {
    socket.emit("move", move);
  } else {
    // Optionally, inform user that move is invalid 
    console.warn("Invalid move attempted:", move);
  }
}

// Update move history UI
function updateMoveList() {
  if (!moveListElement) return;
  moveListElement.innerHTML = "";
  moveHistory.forEach((m, idx) => {
    const li = document.createElement("li");
    li.textContent = m;
    li.value = idx + 1;
    moveListElement.appendChild(li);
  });
}

// Socket handlers
socket.on("playerRole", (role) => {
  playerRole = role; // 'w' or 'b'
  renderBoard();
});

socket.on("spectatorRole", () => {
  playerRole = null;
  renderBoard();
});

socket.on("boardState", (data) => {
  if (!data || !data.fen) return;
  chess.load(data.fen);
  moveHistory = Array.isArray(data.history)
    ? data.history.map((m) => m.san)
    : chess.history().map((m) => m.san);
  updateMoveList();
  renderBoard();
});

socket.on("move", (move) => {
  chess.move(move);
  moveHistory = chess.history({ verbose: true }).map((m) => m.san);
  updateMoveList();
  renderBoard();
});

socket.on("invalidMove", (move) => {
  console.warn("Invalid move from server:", move);
  socket.emit("requestState"); // Request sync if desync suspected
});

// Initial board render on page load
renderBoard();
updateMoveList();
