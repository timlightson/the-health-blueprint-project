import type { CSSProperties } from "react";

/**
 * A number whose digits roll to their next value, like an odometer. Each digit
 * is its own CSS transition, so changing it mid-roll just redirects it. Screen
 * readers get the plain text.
 */
export function RollingNumber({
  value,
  className = "",
}: {
  value: string | number;
  className?: string;
}) {
  const text = String(value);
  return (
    <span className={`roll ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="roll-row">
        {[...text].map((char, i) =>
          /\d/.test(char) ? (
            // Keyed from the right, so ones stay ones when a digit is added.
            <span
              key={`d${text.length - i}`}
              className="roll-digit"
              style={{ "--n": Number(char) } as CSSProperties}
            >
              <span>
                {Array.from({ length: 10 }, (_, n) => (
                  <i key={n}>{n}</i>
                ))}
              </span>
            </span>
          ) : (
            <span key={`c${text.length - i}`} className="roll-mark">
              {char}
            </span>
          ),
        )}
      </span>
    </span>
  );
}
