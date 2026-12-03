import React from 'react';
import { CareerOSProvider, useCareerOS } from './context/CareerOSContext';
import { Sidebar } from './components/layout/Sidebar';
import { TopStatusBar } from './components/layout/TopStatusBar';
import { AgentDrawer } from './components/agent/AgentDrawer';
import { DiscoverModule } from './components/modules/DiscoverModule';
import { RoadmapModule } from './components/modules/RoadmapModule';
import { SkillsModule } from './components/modules/SkillsModule';
import { ProjectsModule } from './components/modules/ProjectsModule';
import { OpportunitiesModule } from './components/modules/OpportunitiesModule';
import { IdentityModule } from './components/modules/IdentityModule';
import { JobsModule } from './components/modules/JobsModule';
import type { ModuleId } from './types/careeros';

const MOBILE_TABS: { id: ModuleId; label: string }[] = [
  { id: 'discover', label: '01 Discover' },
  { id: 'roadmap', label: '02 Roadmap' },
  { id: 'skills', label: '03 Skills' },
  { id: 'projects', label: '04 Projects' },
  { id: 'opportunities', label: '05 Events' },
  { id: 'identity', label: '06 Resume' },
  { id: 'jobs', label: '07 Jobs' },
];

const CareerOSWorkspace: React.FC = () => {
  const { state, setActiveModule } = useCareerOS();

  const renderActiveModule = () => {
    switch (state.activeModule) {
      case 'discover':
        return <DiscoverModule />;
      case 'roadmap':
        return <RoadmapModule />;
      case 'skills':
        return <SkillsModule />;
      case 'projects':
        return <ProjectsModule />;
      case 'opportunities':
        return <OpportunitiesModule />;
      case 'identity':
        return <IdentityModule />;
      case 'jobs':
        return <JobsModule />;
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      {/* Persistent Left Sidebar (hidden on narrow mobile, replaced by top strip) */}
      <div className="hidden md:flex h-full">
        <Sidebar />
      </div>

      {/* Center OS Column */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        <TopStatusBar />

        {/* Mobile Module Switcher */}
        <div className="no-print md:hidden flex gap-1.5 overflow-x-auto px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C111D] shrink-0">
          {MOBILE_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveModule(t.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                state.activeModule === t.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Main Interactive Workspace */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-6xl mx-auto pb-8">{renderActiveModule()}</div>
        </main>
      </div>

      {/* Collapsible Right-Hand AI Career Agent Drawer */}
      <AgentDrawer />
    </div>
  );
};

export function App() {
  return (
    <CareerOSProvider>
      <CareerOSWorkspace />
    </CareerOSProvider>
  );
}

export default App;
