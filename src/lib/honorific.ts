// Alfred: tratamento "patrão" ou "patroa" pelo primeiro nome (pode ser trocado nas preferências do Alfred)
export type Tratamento = "patrao" | "patroa";

const GENERIC = /^(administrador|admin|super|usu[aá]rio|cliente|equipe|suporte|teste|contato|financeiro|comercial)$/i;
const FEM_NOT_A = new Set(["raquel", "isabel", "isabelle", "beatriz", "ingrid", "carmen", "rute", "ruth", "ester", "esther", "lourdes", "mirian", "miriam", "thais", "tais", "ines", "inês", "luz", "liz", "alice", "simone", "denise", "elaine", "aline", "jaqueline", "jackeline", "michele", "michelle", "gisele", "giselle", "daniele", "danielle", "rose", "ivone", "cleide", "ane", "anne", "kelly", "keli", "sueli", "suely", "neide", "eliane", "viviane", "cristiane", "rosane", "solange", "irene", "yasmin", "jasmin", "evelyn", "evellyn", "karen", "caren", "ellen", "helen", "nicole", "nathalie", "natalie", "agnes", "lais", "laís", "noemi", "abigail", "rachel", "mabel", "madalena", "isis", "iris", "cleo", "clarice", "beatrice", "gabrielle", "emily", "emilly", "kamille", "camile", "camille", "jennifer", "jenifer", "taynara", "deise", "adriele", "joyce", "maite", "maitê", "ruthe", "marlene", "arlete", "odete", "berenice", "dulce", "edith", "elisabeth", "elizabeth", "lilian", "liliane", "vivian", "marilene", "marilyn", "ione", "ivete", "nair", "dayane", "tatiane", "josiane", "luciane", "rosemeire", "rosimeire", "lucimar", "edinalva", "zuleide", "graziele", "rayane", "taciane", "milene", "geane", "ariane", "leidiane", "francine", "gislaine", "jordane", "mayane"]);
const MASC_A = new Set(["luca", "lucca", "joshua", "nikita", "jonatha", "andrea", "garcia", "costa", "elias", "jonas", "matias", "tobias", "batista", "isaias", "messias", "josua", "juca", "zeca", "dona", "moa", "bira", "ubirajara", "jurema"]);

export function firstName(name: string) {
  const f = String(name ?? "").trim().split(/\s+/)[0] ?? "";
  if (!f || GENERIC.test(f)) return "";
  return f.charAt(0).toUpperCase() + f.slice(1).toLowerCase();
}

export function guessTratamento(name: string): Tratamento {
  const f = firstName(name).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (!f) return "patrao";
  if (FEM_NOT_A.has(f)) return "patroa";
  if (f.endsWith("a") && !MASC_A.has(f)) return "patroa";
  return "patrao";
}

export const tratamentoWord = (t: Tratamento) => (t === "patroa" ? "patroa" : "patrão");

export function alfredGreeting(name: string, t: Tratamento) {
  const n = firstName(name);
  return `Bem-vind${t === "patroa" ? "a" : "o"}, ${tratamentoWord(t)}${n ? ` ${n}` : ""}. Como posso te ajudar hoje?`;
}
