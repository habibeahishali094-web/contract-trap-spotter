export function chunkText(text: string, maxChars = 6000): string[] {
  const chunks: string[] = [];
  let startIndex = 0;

  while (startIndex < text.length) {
    let endIndex = startIndex + maxChars;
    
    if (endIndex >= text.length) {
      chunks.push(text.slice(startIndex).trim());
      break;
    }

    let boundaryRegex = /[.!?\n]\s/g;
    boundaryRegex.lastIndex = startIndex;
    let lastValidMatch = -1;
    let match;
    
    while ((match = boundaryRegex.exec(text)) !== null) {
      if (match.index < endIndex) {
        lastValidMatch = match.index + 1; // space index
      } else {
        break;
      }
    }

    if (lastValidMatch !== -1 && lastValidMatch > startIndex) {
      endIndex = lastValidMatch;
    } else {
      // Fallback: any space backwards
      let spaceIdx = text.lastIndexOf(' ', endIndex);
      if (spaceIdx > startIndex) {
        endIndex = spaceIdx;
      } else {
        let newlineIdx = text.lastIndexOf('\n', endIndex);
        if (newlineIdx > startIndex) {
          endIndex = newlineIdx;
        }
      }
    }

    chunks.push(text.slice(startIndex, endIndex).trim());
    startIndex = endIndex;
  }

  return chunks.filter(c => c.length > 0);
}
