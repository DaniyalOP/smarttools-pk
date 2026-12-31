import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { ScrollToTop } from './components/layout/ScrollToTop';
import { FirebaseErrorBoundary } from './components/ui/FirebaseErrorBoundary';
import { LoadingSpinner } from './components/ui/LoadingSpinner';
import { PlatformProvider } from './context/PlatformContext';
import { ProgressProvider } from './context/ProgressContext';
import { ThemeProvider } from './context/ThemeContext';

const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })));
const AllToolsPage = lazy(() => import('./pages/AllToolsPage').then((m) => ({ default: m.AllToolsPage })));
const CategoriesPage = lazy(() => import('./pages/CategoriesPage').then((m) => ({ default: m.CategoriesPage })));
const CategoryPage = lazy(() => import('./pages/CategoryPage').then((m) => ({ default: m.CategoryPage })));
const ToolRoutePage = lazy(() => import('./pages/ToolRoutePage').then((m) => ({ default: m.ToolRoutePage })));
const SmartDataCleaner = lazy(() => import('./pages/SmartDataCleaner').then((m) => ({ default: m.SmartDataCleaner })));
const ShadowRemover = lazy(() => import('./pages/ShadowRemover').then((m) => ({ default: m.ShadowRemover })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('./pages/TermsPage').then((m) => ({ default: m.TermsPage })));
const DisclaimerPage = lazy(() => import('./pages/DisclaimerPage').then((m) => ({ default: m.DisclaimerPage })));
const FaqPage = lazy(() => import('./pages/FaqPage').then((m) => ({ default: m.FaqPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));

export default function App() {
  return (
    <FirebaseErrorBoundary>
      <ThemeProvider>
        <ProgressProvider>
          <PlatformProvider>
            <BrowserRouter>
              <ScrollToTop />
              <Layout>
                <Suspense fallback={<LoadingSpinner label="Loading page..." />}>
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/all-tools" element={<AllToolsPage />} />
                    <Route path="/categories" element={<CategoriesPage />} />
                    <Route path="/category/:slug" element={<CategoryPage />} />
                    <Route path="/tools/:slug" element={<ToolRoutePage />} />
                    <Route path="/smart-data-cleaner" element={<SmartDataCleaner />} />
                    <Route path="/shadow-remover" element={<ShadowRemover />} />
                    <Route path="/admin" element={<AdminPage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/contact" element={<ContactPage />} />
                    <Route path="/privacy" element={<PrivacyPage />} />
                    <Route path="/terms" element={<TermsPage />} />
                    <Route path="/disclaimer" element={<DisclaimerPage />} />
                    <Route path="/faq" element={<FaqPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
              </Layout>
            </BrowserRouter>
          </PlatformProvider>
        </ProgressProvider>
      </ThemeProvider>
    </FirebaseErrorBoundary>
  );
}
