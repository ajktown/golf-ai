export const clubGroups = [
  { name: "Woods & hybrid", clubs: ["Driver", "5 Wood", "5 Hybrid"] },
  { name: "Utility & irons", clubs: ["4 PUDI", "5 Iron", "6 Iron", "7 Iron", "8 Iron", "9 Iron"] },
  { name: "Wedges", clubs: ["Pitching wedge", "52°", "56°", "60°"] },
];

export function clubSlug(club: string) {
  return club.toLowerCase().replaceAll(" ", "-").replace("°", "-degree");
}
