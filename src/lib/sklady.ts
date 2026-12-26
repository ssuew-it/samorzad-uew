/**
 * Składy organów Samorządu: Zarząd, RUSS, Komisja Rewizyjna i SKW.
 *
 * Właściwe źródło to zakładka „Składy” w arkuszu „Treści strony”
 * (src/lib/tresci). Lista niżej jest używana tylko wtedy, gdy arkusz nie działa
 * albo zakładki jeszcze nie ma. Kolejność osób = kolejność na stronie.
 *
 * Zdjęcie dobiera się samo po imieniu i nazwisku (src/lib/tresci/parse-sklady.ts).
 */
export type Organ = "przewodniczacy" | "wice" | "zarzad" | "russ" | "kr" | "skw";

/** Obszar, po którym inne podstrony znajdują właściwą osobę do kontaktu. */
export type Obszar = "projects" | "pr" | "hr" | "teaching" | "branch" | "external";

export interface Osoba {
  name: string;
  role: { pl: string; en: string };
  email?: string;
  /** Brak = inicjały. */
  photo?: string;
  area?: Obszar;
}

export interface OsobaWOrganie extends Osoba {
  organ: Organ;
}

export interface Sklady {
  chair: Osoba;
  viceChairs: Osoba[];
  board: Osoba[];
  russ: Osoba[];
  audit: Osoba[];
  election: Osoba[];
}

const mail = (login: string) => `${login}@samorzad.ue.wroc.pl`;
const RADNA = { pl: "", en: "" };

export const SKLADY_Z_KODU: OsobaWOrganie[] = [
  { organ: "przewodniczacy", name: "Karol Vogel", role: { pl: "Przewodniczący Samorządu Studentów", en: "Chair of the Student Government" }, email: mail("karol.vogel"), photo: "/photos/zarzad/karol-vogel.webp" },

  { organ: "wice", name: "Mikołaj Radliński", role: { pl: "Wiceprzewodniczący ds. Strategii i Działań Operacyjnych", en: "Vice-chair for Strategy and Operations" }, email: mail("mikolaj.radlinski"), photo: "/photos/zarzad/mikolaj-radlinski.webp" },
  { organ: "wice", area: "projects", name: "Julia Pytel", role: { pl: "Wiceprzewodnicząca ds. Projektów", en: "Vice-chair for Projects" }, email: mail("julia.pytel"), photo: "/photos/zarzad/julia-pytel.webp" },
  { organ: "wice", area: "pr", name: "Alicja Góralska", role: { pl: "Wiceprzewodnicząca ds. Public Relations", en: "Vice-chair for Public Relations" }, email: mail("alicja.goralska"), photo: "/photos/zarzad/alicja-goralska.webp" },

  { organ: "zarzad", name: "Martyna Porębska", role: { pl: "Członkini Zarządu ds. Administracji", en: "Board Member for Administration" }, email: mail("martyna.porebska"), photo: "/photos/zarzad/martyna-porebska.webp" },
  { organ: "zarzad", area: "external", name: "Zuzanna Bąk", role: { pl: "Członkini Zarządu ds. Kontaktów Zewnętrznych", en: "Board Member for External Relations" }, email: mail("zuzanna.bak"), photo: "/photos/zarzad/zuzanna-bak.webp" },
  { organ: "zarzad", area: "teaching", name: "Martyna Staniszewska", role: { pl: "Członkini Zarządu ds. Dydaktyki i Jakości Kształcenia", en: "Board Member for Teaching & Quality of Education" }, email: mail("martyna.staniszewska"), photo: "/photos/zarzad/martyna-staniszewska.webp" },
  { organ: "zarzad", name: "Alicja Rózik", role: { pl: "Członkini Zarządu ds. Promocji", en: "Board Member for Promotion" }, email: mail("alicja.rozik"), photo: "/photos/zarzad/alicja-rozik.webp" },
  { organ: "zarzad", name: "Katarzyna Krzepkowska", role: { pl: "Członkini Zarządu ds. Finansów", en: "Board Member for Finance" }, email: mail("katarzyna.krzepkowska"), photo: "/photos/zarzad/katarzyna-krzepkowska.webp" },
  { organ: "zarzad", area: "hr", name: "Lena Kwoka", role: { pl: "Członkini Zarządu ds. Human Resources", en: "Board Member for Human Resources" }, email: mail("lena.kwoka"), photo: "/photos/zarzad/lena-kwoka.webp" },
  { organ: "zarzad", area: "branch", name: "Szymon Woźniak", role: { pl: "Członek Zarządu ds. Filii w Jeleniej Górze", en: "Board Member for the Jelenia Góra Branch" }, email: mail("szymon.wozniak"), photo: "/photos/filia/szymon-wozniak.webp" },

  ...(
    [
      ["Aleksandra Sobańtka", "aleksandra-sobantka"],
      ["Bartosz Buczkowski", "bartosz-buczkowski"],
      ["Bartosz Bakalarz", "bartosz-bakalarz"],
      ["Bartosz Giełzak", "bartosz-gielzak"],
      ["Ewa Sosińska", "ewa-sosinska"],
      ["Ewelina Kaźmierczak", "ewelina-kazmierczak"],
      ["Jakub Buchta", "jakub-buchta"],
      ["Karina Służyńska", "karina-sluzynska"],
      ["Karolina Bąk", "karolina-bak"],
      ["Kornelia Wojtasik", "kornelia-wojtasik"],
      ["Maja Łońska", "maja-lonska"],
      ["Marta Lisowska", "marta-lisowska"],
      ["Mateusz Szczepański"],
      ["Wiktoria Stokłosa", "wiktoria-stoklosa"],
      ["Zofia Palus", "zofia-palus"],
    ] as [string, string?][]
  ).map(([name, plik]): OsobaWOrganie => ({
    organ: "russ",
    name,
    role: RADNA,
    ...(plik ? { photo: `/photos/russ/${plik}-twarz.webp` } : {}),
  })),

  { organ: "kr", name: "Magdalena Skoczylas", role: { pl: "Przewodnicząca", en: "Chair" }, photo: "/photos/kr/magdalena-skoczylas.webp" },
  { organ: "kr", name: "Dawid Rutkowski", role: { pl: "Członek", en: "Member" }, photo: "/photos/kr/dawid-rutkowski.webp" },
  { organ: "kr", name: "Karol Szewczuk", role: { pl: "Członek", en: "Member" }, photo: "/photos/kr/karol-szewczuk.webp" },

  { organ: "skw", name: "Hubert Gościmski", role: { pl: "Przewodniczący", en: "Chair" }, photo: "/photos/skw/hubert-goscimski.webp" },
  { organ: "skw", name: "Aleksandra Kotwica", role: { pl: "Członkini", en: "Member" }, photo: "/photos/skw/aleksandra-kotwica.webp" },
  { organ: "skw", name: "Emilia Kleta", role: { pl: "Członkini", en: "Member" }, photo: "/photos/skw/emilia-kleta.webp" },
];

/** Czy osoba przewodniczy organowi (Komisja Rewizyjna stawia ją pośrodku). */
export const przewodniczy = (o: Osoba) => /^przewodnicz/i.test(o.role.pl);

/**
 * Lista osób → składy organów. Przewodniczący, Wiceprzewodniczący i Zarząd
 * zawsze kogoś mają, więc gdy ich wierszy brakuje (np. ktoś właśnie edytuje
 * arkusz), zostaje kopia z kodu, a `braki` mówi, czego brakuje. Pusta RUSS, KR
 * i SKW to prawdziwy stan: strona pokazuje wakaty albo „wkrótce”.
 */
export function zlozSklady(osoby: OsobaWOrganie[]): { sklady: Sklady; braki: string[] } {
  const braki: string[] = [];
  const wez = (organ: Organ) => osoby.filter((o) => o.organ === organ);
  const albo = (organ: Organ, nazwa: string) => {
    const lista = wez(organ);
    if (lista.length > 0) return lista;
    braki.push(nazwa);
    return SKLADY_Z_KODU.filter((o) => o.organ === organ);
  };
  return {
    sklady: {
      chair: albo("przewodniczacy", "Przewodniczący")[0],
      viceChairs: albo("wice", "Wiceprzewodniczący"),
      board: albo("zarzad", "Zarząd"),
      russ: wez("russ"),
      audit: wez("kr"),
      election: wez("skw"),
    },
    braki,
  };
}

/** Osoba z Prezydium albo Zarządu odpowiadająca za dany obszar. */
export function osobaOd(sklady: Sklady, area: Obszar): Osoba | undefined {
  return [...sklady.viceChairs, ...sklady.board].find((o) => o.area === area);
}
