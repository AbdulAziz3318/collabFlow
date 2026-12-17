export default function Doodles() {
  return (
    <div className="cf-doodles" aria-hidden="true">
      <span className="cf-doodle cf-doodle--star">✳</span>
      <span className="cf-doodle cf-doodle--sparkle">✦</span>
      <span className="cf-doodle cf-doodle--code">&lt;/&gt;</span>
      <span className="cf-doodle cf-doodle--branch">
        <svg viewBox="0 0 44 58" fill="none">
          <path d="M12 8v28c0 8 6 13 14 13h5M12 22c0 7 6 12 14 12h5" />
          <circle cx="12" cy="8" r="4" />
          <circle cx="33" cy="49" r="4" />
          <circle cx="33" cy="34" r="4" />
        </svg>
      </span>
      <span className="cf-doodle cf-doodle--squiggle">〰</span>
      <span className="cf-doodle cf-doodle--dots">···</span>
    </div>
  );
}
