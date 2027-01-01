export type CategorySlug =
  | 'image-tools'
  | 'pdf-tools'
  | 'text-tools'
  | 'developer-tools'
  | 'calculator-tools'
  | 'unit-conversion'
  | 'color-tools'
  | 'generator-tools'
  | 'seo-tools'
  | 'audio-tools'
  | 'video-tools'
  | 'file-tools'
  | 'data-tools'
  | 'finance'
  | 'ai-studio';

export type ToolStatus = 'live' | 'coming-soon' | 'limited';

export type ToolSuite =
  | 'image'
  | 'pdf'
  | 'text'
  | 'developer'
  | 'calculator'
  | 'unit'
  | 'color'
  | 'generator'
  | 'seo'
  | 'audio'
  | 'video'
  | 'file'
  | 'data'
  | 'ai'
  | 'pro';

export interface ToolFaq {
  question: string;
  answer: string;
}

export interface CategoryDefinition {
  slug: CategorySlug;
  name: string;
  shortName: string;
  description: string;
  metaDescription: string;
  iconName: string;
  accent: string; // Tailwind text color class for subtle icon tint
}

export interface ToolDefinition {
  slug: string;
  canonicalSlug?: string; // If this tool aliases another tool's primary URL
  name: string;
  shortDescription: string;
  description: string;
  metaTitle: string;
  metaDescription: string;
  category: CategorySlug;
  secondaryCategories?: CategorySlug[];
  suite: ToolSuite;
  keywords: string[];
  popular?: boolean;
  recentlyAdded?: boolean;
  status: ToolStatus;
  badge?: 'device' | 'ai';
  limitationNote?: string;
  maxFileSizeMB?: number;
  acceptedTypes?: string;
  faqs: ToolFaq[];
}
