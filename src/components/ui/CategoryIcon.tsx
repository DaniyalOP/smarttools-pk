import {
  ArrowLeftRight,
  AudioLines,
  Calculator,
  Code2,
  Database,
  FileText,
  FolderArchive,
  Image,
  Landmark,
  Palette,
  Search,
  Sparkles,
  Type,
  Video,
  Wand2,
  Wrench,
} from 'lucide-react';

const ICONS = {
  Image,
  FileText,
  Type,
  Code2,
  Database,
  Calculator,
  ArrowLeftRight,
  Palette,
  Wand2,
  Search,
  AudioLines,
  Video,
  FolderArchive,
  Landmark,
  Sparkles,
};

export function CategoryIcon({ name, className = 'w-5 h-5' }: { name: string; className?: string }) {
  const Icon = ICONS[name as keyof typeof ICONS] || Wrench;
  return <Icon className={className} aria-hidden="true" />;
}
