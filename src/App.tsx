import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { ScrollToTop } from './components/layout/ScrollToTop';
import { FirebaseErrorBoundary } from './components/ui/FirebaseErrorBoundary';
import { PlatformProvider } from './context/PlatformContext';
import { ProgressProvider } from './context/ProgressContext';
import { ThemeProvider } from './context/ThemeContext';
import { AboutPage } from './pages/AboutPage';
import { AdminPage } from './pages/AdminPage';
import { AllToolsPage } from './pages/AllToolsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CategoryPage } from './pages/CategoryPage';
import { ContactPage } from './pages/ContactPage';
import { DisclaimerPage } from './pages/DisclaimerPage';
import { FaqPage } from './pages/FaqPage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { ShadowRemover } from './pages/ShadowRemover';
import { SmartDataCleaner } from './pages/SmartDataCleaner';
import { TermsPage } from './pages/TermsPage';
import { ToolRoutePage } from './pages/ToolRoutePage';

export default function App() {
  return (
    <FirebaseErrorBoundary>
      <ThemeProvider>
        <ProgressProvider>
          <PlatformProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Layout>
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
            </Layout>
          </BrowserRouter>
          </PlatformProvider>
        </ProgressProvider>
      </ThemeProvider>
    </FirebaseErrorBoundary>
  );
}
