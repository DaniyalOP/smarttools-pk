import { lazy, Suspense, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { ToolPageShell } from '../components/ui/ToolPageShell';
import { getToolBySlug } from '../data/tools';
import { applySeo } from '../utils/seo';
import { NotFoundPage } from './NotFoundPage';

const ImageToolsSuite = lazy(() => import('../components/tools/image/ImageToolsSuite'));
const PdfToolsSuite = lazy(() => import('../components/tools/pdf/PdfToolsSuite'));
const TextToolsSuite = lazy(() => import('../components/tools/text/TextToolsSuite'));
const DeveloperToolsSuite = lazy(() => import('../components/tools/developer/DeveloperToolsSuite'));
const CalculatorToolsSuite = lazy(() => import('../components/tools/calculator/CalculatorToolsSuite'));
const UnitToolsSuite = lazy(() => import('../components/tools/unit/UnitToolsSuite'));
const ColorToolsSuite = lazy(() => import('../components/tools/color/ColorToolsSuite'));
const GeneratorToolsSuite = lazy(() => import('../components/tools/generator/GeneratorToolsSuite'));
const SeoToolsSuite = lazy(() => import('../components/tools/seo/SeoToolsSuite'));
const AudioToolsSuite = lazy(() => import('../components/tools/audio/AudioToolsSuite'));
const VideoToolsSuite = lazy(() => import('../components/tools/video/VideoToolsSuite'));
const FileToolsSuite = lazy(() => import('../components/tools/file/FileToolsSuite'));
const ProToolsSuite = lazy(() => import('../components/tools/pro/ProToolsSuite'));
const SmartDataCleanerWorkspace = lazy(() =>
  import('./SmartDataCleaner').then((m) => ({ default: m.SmartDataCleanerWorkspace })),
);
const ShadowRemoverWorkspace = lazy(() =>
  import('./ShadowRemover').then((m) => ({ default: m.ShadowRemoverWorkspace })),
);

export function ToolRoutePage() {
  const { slug } = useParams<{ slug: string }>();
  const tool = slug ? getToolBySlug(slug) : undefined;
  const activeSlug = tool?.canonicalSlug || tool?.slug || '';

  useEffect(() => {
    if (!tool) return;
    applySeo({
      title: tool.metaTitle,
      description: tool.metaDescription,
      canonicalPath: `/tools/${tool.canonicalSlug || tool.slug}`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: tool.name,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'All',
        description: tool.metaDescription,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
    });
  }, [tool]);

  if (!tool) return <NotFoundPage />;

  const renderSuite = () => {
    switch (tool.suite) {
      case 'image': return <ImageToolsSuite slug={activeSlug} />;
      case 'pdf': return <PdfToolsSuite slug={activeSlug} />;
      case 'text': return <TextToolsSuite slug={activeSlug} />;
      case 'developer': return <DeveloperToolsSuite slug={activeSlug} />;
      case 'calculator': return <CalculatorToolsSuite slug={activeSlug} />;
      case 'unit': return <UnitToolsSuite slug={activeSlug} />;
      case 'color': return <ColorToolsSuite slug={activeSlug} />;
      case 'generator': return <GeneratorToolsSuite slug={activeSlug} />;
      case 'seo': return <SeoToolsSuite slug={activeSlug} />;
      case 'audio': return <AudioToolsSuite slug={activeSlug} />;
      case 'video': return <VideoToolsSuite slug={activeSlug} />;
      case 'file': return <FileToolsSuite slug={activeSlug} />;
      case 'pro': return <ProToolsSuite slug={activeSlug} />;
      case 'data': return <SmartDataCleanerWorkspace />;
      case 'ai': return <ShadowRemoverWorkspace />;
      default: return <TextToolsSuite slug={activeSlug} />;
    }
  };

  return (
    <ToolPageShell tool={tool}>
      <Suspense fallback={<LoadingSpinner label={`Loading ${tool.name}...`} />}>
        {renderSuite()}
      </Suspense>
    </ToolPageShell>
  );
}
