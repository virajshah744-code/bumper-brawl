function GameMessage({ text }) {                            // big text on top of the canvas ("X wins!")
  if (!text) return null;                                   // no message → draw nothing

  return <div className="game-message">{text}</div>;
}

export default GameMessage;
