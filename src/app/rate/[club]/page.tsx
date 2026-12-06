import Link from "next/link";
import { notFound } from "next/navigation";
import { clubGroups, clubSlug } from "../../../clubs";

const clubs = clubGroups.flatMap((group) => group.clubs);
const scores = [
  { value: 5, label: "Ideal" },
  { value: 4, label: "Good" },
  { value: 3, label: "Okay" },
  { value: 2, label: "Bad" },
  { value: 1, label: "Really bad (shanks etc)" },
];

export const metadata = { title: "Rate your shot" };
export const dynamicParams = false;

export function generateStaticParams() {
  return clubs.map((club) => ({ club: clubSlug(club) }));
}

export default async function RateShot({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const club = clubs.find((name) => clubSlug(name) === slug);
  if (!club) notFound();

  return (
    <main className="rating-page">
      <Link className="back-link" href="/">← Change club</Link>
      <fieldset key={slug}>
        <legend>
          <span className="selected-club">{club}</span>
          <h1>Rate your shot</h1>
        </legend>
        <div className="options">
          {scores.map(({ value, label }) => (
            <label className="option" key={value}>
              <span><strong>{value}</strong>: {label}</span>
              <input type="radio" name="shot-score" value={value} required />
            </label>
          ))}
        </div>
      </fieldset>
    </main>
  );
}
