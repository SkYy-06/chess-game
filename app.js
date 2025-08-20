// server.js
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");
const { Chess } = require("chess.js");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const chess = new Chess();
let players = { white: null, black: null };

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  res.render("index");
});

io.on("connection", (socket) => {
  console.log("connected:", socket.id);

  // assign role
  if (!players.white) {
    players.white = socket.id;
    socket.emit("playerRole", "w");
  } else if (!players.black) {
    players.black = socket.id;
    socket.emit("playerRole", "b");
  } else {
    socket.emit("spectatorRole");
  }

  // send initial authoritative state to the new client
  socket.emit("boardState", {
    fen: chess.fen(),
    history: chess.history({ verbose: true }),
  });

  socket.on("move", (move) => {
    try {
      // enforce that only the correct socket can move on its turn
      if (chess.turn() === "w" && socket.id !== players.white) return;
      if (chess.turn() === "b" && socket.id !== players.black) return;

      const result = chess.move(move);
      if (result) {
        // broadcast authoritative state (fen + history) to everyone
        io.emit("boardState", {
          fen: chess.fen(),
          history: chess.history({ verbose: true }),
        });
      } else {
        socket.emit("invalidMove", move);
      }
    } catch (err) {
      console.error("move error:", err);
      socket.emit("invalidMove", move);
    }
  });

  socket.on("disconnect", () => {
    if (socket.id === players.white) players.white = null;
    if (socket.id === players.black) players.black = null;
    console.log("disconnect:", socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log("Server listening on http://localhost:" + PORT);
});
