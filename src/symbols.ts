// Atelier v18.2 letter maps. These values are excluded from all market tests.
export function symbols(name: string) {
  const letters = name
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 64)
    .split('');
  const reduce = (n: number) => {
    const chain = [n];
    while (n > 9 && ![11, 22, 33].includes(n)) {
      n = String(n)
        .split('')
        .reduce((s, x) => s + Number(x), 0);
      chain.push(n);
    }
    return chain;
  };
  const cipher = (map: string) => {
    const values = letters.map((c) => Number(map[c.charCodeAt(0) - 65]));
    const chain = reduce(values.reduce((a, b) => a + b, 0));
    return { values, chain, root: chain.at(-1)! };
  };
  return { letters, py: cipher('12345678912345678912345678'), ch: cipher('12345835112345781234666517') };
}
