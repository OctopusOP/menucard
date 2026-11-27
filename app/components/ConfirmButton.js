"use client";

// Submit button that asks for confirmation first.
export default function ConfirmButton({ message, children, className }) {
  return (
    <button
      className={className}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
