import Link from "next/link";
import { clubGroups, clubSlug } from "../clubs";

export default function ClubSelector() {
  return (
    <main>
      <h1>Select a club</h1>
      {clubGroups.map(({ name, clubs }) => (
        <section key={name}>
          <h2>{name}</h2>
          <div className="options">
            {clubs.map((club) => (
              <Link className="option" href={`/rate/${clubSlug(club)}/`} key={club}>
                {club}
                <span aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
