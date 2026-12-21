/**
 * Pixel-art study room behind the pet studio companion. Built from simple
 * blocks and CSS gradients so it adds personality without images or runtime
 * assets. The scene follows the pet's sleepy mood (night vs. day) and every
 * transition is disabled under prefers-reduced-motion.
 */
export function PetRoom({ night }: { night: boolean }) {
  return (
    <div
      aria-hidden="true"
      data-scene={night ? "night" : "day"}
      className="pet-room pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div className="pet-room-window">
        <div className="pet-room-sky">
          <span className="pet-room-sun" />
          <span className="pet-room-moon" />
          <span className="pet-room-star pet-room-star-a" />
          <span className="pet-room-star pet-room-star-b" />
          <span className="pet-room-star pet-room-star-c" />
          <span className="pet-room-cloud pet-room-cloud-a" />
          <span className="pet-room-cloud pet-room-cloud-b" />
        </div>
        <span className="pet-room-mullion-v" />
        <span className="pet-room-mullion-h" />
        <span className="pet-room-sill" />
      </div>

      <div className="pet-room-shelf">
        <span className="pet-room-book pet-room-book-a" />
        <span className="pet-room-book pet-room-book-b" />
        <span className="pet-room-book pet-room-book-c" />
        <span className="pet-room-book pet-room-book-d" />
        <span className="pet-room-plant">
          <span className="pet-room-leaf pet-room-leaf-a" />
          <span className="pet-room-leaf pet-room-leaf-b" />
          <span className="pet-room-pot" />
        </span>
      </div>

      <div className="pet-room-poster">
        <span />
        <span />
        <span />
      </div>

      <div className="pet-room-floor" />
      <div className="pet-room-rug" />
      <div className="pet-room-floor-light" />
    </div>
  );
}
