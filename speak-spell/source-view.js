// Read the authored source so the production inspector preserves names and comments.
export function sourceSections(source) {
  const declarations = new Map(
    Array.from(
      source.matchAll(/^export (?:function|class) (\w+)[\s\S]*?^}/gm),
      (match) => [match[1], match[0]],
    ),
  );
  return {
    rom: declarations.get("readFrame"),
    excitation: declarations.get("Exciter"),
    filter: declarations.get("latticeStep"),
    speaker: declarations.get("clipOutput"),
  };
}
