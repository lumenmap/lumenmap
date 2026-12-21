export const palette = ["#5eead4","#fda4af","#c4b5fd","#fde047","#93c5fd","#fdba74","#bef264","#f0abfc"];
const tokens = new Map([
  ["circle",0], ["circle.com",0], ["centre.io",0], ["soroswap.finance",1],
  ["blend.capital",2], ["moneygram",3], ["lobstr",4], ["kraken.com",5],
  ["aqua.network",6], ["reflector.network",7],
]);

export function protocolColor(protocol: string) {
  const name = protocol.trim().toLowerCase();
  let hash = 2166136261;
  for (let i=0; i<name.length; i++) {
    hash = Math.imul(hash ^ name.charCodeAt(i), 16777619);
  }
  return palette[tokens.get(name) ?? ((hash >>> 0) % palette.length)];
}
