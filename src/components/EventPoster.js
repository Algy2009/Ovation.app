import { posterFor } from "@/lib/data";

export default function EventPoster({ event, className = "" }) {
  if (event.poster) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={event.poster} alt={event.name} className={`object-cover ${className}`} />;
  }

  const tint = posterFor(event.id);
  return (
    <div
      className={`relative flex items-end overflow-hidden ${className}`}
      style={{
        background: `linear-gradient(155deg, ${tint}38 0%, #14161b 75%)`,
      }}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            "repeating-linear-gradient(115deg, transparent 0 18px, rgba(255,255,255,0.04) 18px 19px)",
        }}
      />
      <p
        className="relative w-full break-words p-4 font-display leading-[0.9] text-[#f4f4f5]/95"
        style={{ fontSize: "clamp(15px, 11%, 32px)" }}
      >
        {event.name}
      </p>
    </div>
  );
}
