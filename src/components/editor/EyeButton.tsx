import styles from "@/components/ui/IconButton.module.scss";

interface EyeButtonProps {
  name: string;
  isOn: boolean;
  onClick: () => void;
}

/** EyeButton — shows exactly where something is on the map. */
export function EyeButton({ name, isOn, onClick }: EyeButtonProps) {
  return (
    <button
      type="button"
      className={styles.root}
      aria-pressed={isOn}
      aria-label={`Show ${name} on the map`}
      title="Show on the map"
      onClick={onClick}
    >
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    </button>
  );
}
