import { useState } from 'react';
import { ImportFlow } from '../import/ImportFlow';
import { PromoImportFlow } from '../import/PromoImportFlow';
import { RewardsImportFlow } from '../import/RewardsImportFlow';
import { TalentDiscussionPage } from '../talent-discussion/TalentDiscussionPage';
import { RubricImportFlow } from '../promo-discussion/RubricImportFlow';
import { BackupPanel } from '../backup/BackupPanel';
import { OrgExportPanel } from '../backup/OrgExportPanel';
import { PlaygroundSettingsPanel } from '../playground/PlaygroundSettingsPanel';

type SettingsTab = 'import' | 'promos' | 'rewards' | 'talent' | 'rubric' | 'share' | 'playground' | 'backup';

const tabs: { key: SettingsTab; label: string }[] = [
  { key: 'import', label: 'Import People' },
  { key: 'promos', label: 'Import Promos' },
  { key: 'rewards', label: 'Import Rewards' },
  { key: 'talent', label: 'Talent Discussion' },
  { key: 'rubric', label: 'Promo Rubric' },
  { key: 'share', label: 'Share with Manager' },
  { key: 'playground', label: 'Org Playground' },
  { key: 'backup', label: 'Backup & Restore' },
];

export function SettingsPage() {
  const [tab, setTab] = useState<SettingsTab>('import');

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-walnut">Settings</h1>
      </div>

      <div className="mb-8 border-b border-border">
        <nav className="flex gap-8">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`pb-2.5 text-sm font-medium transition-colors ${
                tab === t.key
                  ? 'border-b-2 border-walnut text-walnut'
                  : 'text-warm-gray hover:text-walnut'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="rounded-lg border border-border bg-cream-card p-6">
        {tab === 'import' && <ImportFlow inline />}
        {tab === 'promos' && <PromoImportFlow inline />}
        {tab === 'rewards' && <RewardsImportFlow inline />}
        {tab === 'talent' && <TalentDiscussionPage hideHeader />}
        {tab === 'rubric' && <RubricImportFlow inline />}
        {tab === 'share' && <OrgExportPanel />}
        {tab === 'playground' && <PlaygroundSettingsPanel />}
        {tab === 'backup' && <BackupPanel inline />}
      </div>
    </div>
  );
}
