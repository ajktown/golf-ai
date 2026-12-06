import { createRoot } from "react-dom/client";
import "./style.css";

const clubGroups = [
  { name: "Woods & hybrid", clubs: ["Driver", "5 Wood", "5 Hybrid"] },
  { name: "Utility & irons", clubs: ["4 PUDI", "5 Iron", "6 Iron", "7 Iron", "8 Iron", "9 Iron"] },
  { name: "Wedges", clubs: ["Pitching wedge", "52°", "56°", "60°"] },
];

function ClubSelector() {
  return (
    <main>
      <fieldset>
        <legend>
          <h1>Select a club</h1>
        </legend>
        {clubGroups.map(({ name, clubs }) => (
          <section key={name}>
            <h2>{name}</h2>
            <div className="club-options">
              {clubs.map((club) => (
                <label className="club-option" key={club}>
                  {club}
                  <input type="radio" name="club" value={club} />
                </label>
              ))}
            </div>
          </section>
        ))}
      </fieldset>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<ClubSelector />);
