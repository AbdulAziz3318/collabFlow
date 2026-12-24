/**
 * @param {{ shape: "rectangle" }} props
 */
export default function CharacterShape({ shape }) {
  if (shape !== "rectangle") {
    throw new Error(`Unknown character shape: ${shape}`);
  }

  return <div className="cf-character-surface" aria-hidden="true" />;
}
