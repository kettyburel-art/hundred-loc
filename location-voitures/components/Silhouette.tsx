// Dessin générique par catégorie, affiché tant qu'aucune photo n'a été ajoutée.
const F: Record<string, { c: string; v: string[]; r: [number, number] }> = {
  Citadine: { r: [82, 238], c: "M30 104c-3-20 4-29 30-34 14-22 28-38 52-40h70c26 0 44 14 62 40 24 3 38 10 40 34z", v: ["M88 68c10-16 18-24 34-25h20v25z", "M152 43h28c18 0 30 9 42 25h-70z"] },
  Berline: { r: [78, 246], c: "M16 104c-3-20 4-30 34-34 22-3 34-6 52-20 14-10 24-16 44-16h34c26 0 40 8 58 28 34 2 62 8 64 42z", v: ["M106 64c14-12 24-17 40-17h14v17z", "M170 47h12c16 0 28 6 38 17h-50z"] },
  Familiale: { r: [78, 246], c: "M18 104c-3-20 4-30 32-36 18-22 32-40 58-42h116c26 1 46 10 56 34 8 8 12 20 12 44z", v: ["M84 66c12-17 20-26 36-27h22v27z", "M152 39h44v27h-44z", "M206 39h18c16 1 28 8 36 27h-54z"] },
  SUV: { r: [80, 244], c: "M22 100c-4-24 2-36 30-42 16-20 28-36 54-38h100c30 0 46 12 60 36 16 8 24 20 22 44z", v: ["M82 56c12-15 20-23 36-24h24v24z", "M152 32h36v24h-36z", "M198 32h10c18 1 28 8 38 24h-48z"] },
  Utilitaire: { r: [74, 250], c: "M14 104c-4-22 0-34 24-40 14-22 26-44 54-48h192c16 0 24 8 24 24v64z", v: ["M60 60c10-17 18-30 36-32h24v32z"] },
};
export function Silhouette({ categorie }: { categorie: string }) {
  const f = F[categorie] ?? F.Berline;
  return (
    <svg viewBox="0 0 320 132" role="img" aria-label="Illustration générique, photo à venir">
      <path d="M8 126h304" stroke="#c5a572" strokeWidth="1" />
      <path d={f.c} fill="#343434" stroke="#c5a572" strokeWidth="1.5" strokeLinejoin="round" />
      {f.v.map((d) => <path key={d} d={d} fill="#181816" stroke="#6d685f" strokeWidth="1" strokeLinejoin="round" />)}
      {f.r.map((x) => <g key={x}><circle cx={x} cy="102" r="24" fill="#101010" stroke="#c5a572" strokeWidth="1.5" /><circle cx={x} cy="102" r="13" fill="#202020" stroke="#6d685f" /></g>)}
    </svg>
  );
}
export function Vue({ v }: { v: { photo: string | null; categorie: string; marque: string; modele: string } }) {
  return <div className="vue">{v.photo ? <img src={`/api/photos/${v.photo}`} alt={`${v.marque} ${v.modele}`} loading="lazy" /> : <Silhouette categorie={v.categorie} />}</div>;
}
export const Plaque = ({ n }: { n: string }) => <span className="plaque"><b>{n}</b></span>;
