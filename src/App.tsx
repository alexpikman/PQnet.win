import { useEffect, useState } from 'react';
import { Activity, X } from 'lucide-react';
import UniversalPanelRenderer from './layout/UniversalPanelRenderer';
import { renderRegisteredPanel } from './panels/panelRenderers';
import ExtensionStudioModal from './panels/ExtensionStudioModal';
import LiveSiteCanvas from './studio/LiveSiteCanvas';
import TopBar from './studio/TopBar';
import DocumentationPage from './documentation/DocumentationPage';
import { useCoreStore } from './core/store';

export default function App() {
  const theme = useCoreStore((s) => s.theme);
  const toastMessage = useCoreStore((s) => s.toastMessage);
  const clearToast = useCoreStore((s) => s.clearToast);
  const [extensionsOpen, setExtensionsOpen] = useState(false);
  const [documentationOpen, setDocumentationOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(clearToast, 3000);
    return () => window.clearTimeout(timer);
  }, [toastMessage, clearToast]);

  return (
    <div className="app-shell">
      <TopBar onOpenExtensions={() => setExtensionsOpen(true)} onOpenDocumentation={() => setDocumentationOpen(true)} />
      <UniversalPanelRenderer
        center={<LiveSiteCanvas />}
        renderPanel={(panel) =>
          renderRegisteredPanel(panel, {
            onOpenExtensions: () => setExtensionsOpen(true),
          })
        }
      />
      {extensionsOpen && <ExtensionStudioModal onClose={() => setExtensionsOpen(false)} />}
      {documentationOpen && <DocumentationPage onClose={() => setDocumentationOpen(false)} />}
      {toastMessage && (
        <div className="toast" role="status">
          <Activity size={15} />
          <span>{toastMessage}</span>
          <button onClick={clearToast} aria-label="Закрыть уведомление">
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
