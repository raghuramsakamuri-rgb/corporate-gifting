"use client";

/** A submit button that asks before doing something that can't be undone. */
export function ConfirmButton({ message, className, style, children }: { message: string; className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  return (
    <button
      className={className}
      style={style}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
