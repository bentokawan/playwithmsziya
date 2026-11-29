import { useEffect } from 'react';
import { domAnimation, LazyMotion } from 'motion/react';
import { BrowserRouter } from 'react-router-dom';
import { installSpatialNav } from '@/lib/device/spatialNav';
import { ContentProvider } from '@/lib/content/ContentProvider';
import { ErrorBoundary } from './ErrorBoundary';
import { AudioProvider } from './providers/AudioProvider';
import { PreferencesProvider } from './providers/PreferencesProvider';
import { AppRoutes } from './routes';

export default function App() {
  useEffect(() => installSpatialNav(document), []);
  return (
    <PreferencesProvider>
      <ErrorBoundary>
        <ContentProvider>
          <AudioProvider>
            <LazyMotion features={domAnimation} strict>
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </LazyMotion>
          </AudioProvider>
        </ContentProvider>
      </ErrorBoundary>
    </PreferencesProvider>
  );
}
