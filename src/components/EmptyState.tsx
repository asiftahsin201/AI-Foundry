import Icon, { type IconName } from "@/components/Icon";

export default function EmptyState({ icon = "inbox", title, children }: { icon?: IconName; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl bg-canvas px-6 py-10 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lilac text-brand">
        <Icon name={icon} />
      </span>
      <p className="font-semibold text-ink">{title}</p>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}
