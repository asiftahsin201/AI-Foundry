export function initials(name: string) {
  return name
    .replace(/\(.*?\)/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export default function Initials({ name, size = "sm" }: { name: string; size?: "sm" | "lg" }) {
  const cls = size === "lg" ? "h-16 w-16 text-xl rounded-2xl" : "h-9 w-9 text-sm rounded-lg";
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center bg-lilac-strong font-bold text-brand ${cls}`}>
      {initials(name)}
    </span>
  );
}
