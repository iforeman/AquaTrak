import {
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  ScanLine,
  FolderOpen,
  Pencil,
  Search,
  Star,
  Trash2,
  type LucideIcon,
} from 'lucide-react';

export interface RecordToolbarProps {
  onFirst: () => void;
  onPrev: () => void;
  onNext: () => void;
  onLast: () => void;
  onScan: () => void;
  onOpen: () => void;
  onEdit: () => void;
  onSetDefault: () => void;
  onDelete: () => void;
  isDefault: boolean;
  hasSelection: boolean;
  search: string;
  onSearch: (v: string) => void;
}

const ToolBtn = ({
  icon: Icon,
  label,
  text,
  onClick,
  disabled,
  pressed,
}: {
  icon: LucideIcon;
  label: string;
  text?: string;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
}) => (
  <button
    type="button"
    aria-label={label}
    aria-pressed={pressed ? "true" : undefined}
    title={label}
    onClick={onClick}
    disabled={disabled}
    className={text ? "neu-btn h-9 gap-1.5 px-2.5 py-0 text-sm whitespace-nowrap" : "neu-btn size-9 p-0 rounded-full"}
  >
    <Icon size={16} aria-hidden />
    {text}
  </button>
);

const Sep = () => <span aria-hidden className="w-1" />;

const RecordToolbar = ({
  onFirst,
  onPrev,
  onNext,
  onLast,
  onScan,
  onOpen,
  onEdit,
  onSetDefault,
  onDelete,
  isDefault,
  hasSelection,
  search,
  onSearch,
}: RecordToolbarProps) => (
  <div
    role="toolbar"
    aria-label="Tank records"
    data-filter-toolbar
    className="flex min-w-0 flex-1 basis-full flex-wrap items-center gap-1.5 xl:flex-nowrap 2xl:basis-auto"
  >
    <div className="flex items-center gap-1">
      <ToolBtn icon={ChevronsLeft} label="First tank" onClick={onFirst} />
      <ToolBtn icon={ChevronLeft} label="Previous tank" onClick={onPrev} />
      <ToolBtn icon={ChevronRight} label="Next tank" onClick={onNext} />
      <ToolBtn icon={ChevronsRight} label="Last tank" onClick={onLast} />
    </div>
    <Sep />
    <div className="flex flex-wrap items-center gap-1.5">
      <ToolBtn icon={ScanLine} label="Scan a tank" text="Scan" onClick={onScan} />
      <ToolBtn icon={FolderOpen} label="Open tank" text="Open" onClick={onOpen} disabled={!hasSelection} />
      <ToolBtn icon={Pencil} label="Edit tank" text="Edit" onClick={onEdit} disabled={!hasSelection} />
      <ToolBtn
        icon={Star}
        label={isDefault ? "Default tank" : "Set as default tank"}
        text="Default"
        onClick={onSetDefault}
        disabled={!hasSelection}
        pressed={isDefault}
      />
      <ToolBtn icon={Trash2} label="Delete tank" text="Delete" onClick={onDelete} disabled={!hasSelection} />
    </div>
    <label className="neu-inset ml-auto flex h-9 min-w-24 max-w-56 flex-1 items-center gap-2">
      <Search size={16} aria-hidden className="shrink-0 text-[var(--neu-text-muted)]" />
      <input
        type="search"
        aria-label="Search tanks"
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        className="w-full min-w-0 bg-transparent text-sm outline-none"
      />
    </label>
  </div>
);

export default RecordToolbar;
