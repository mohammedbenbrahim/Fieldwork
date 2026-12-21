import { useState } from 'react'
import AccountSettings from './AccountSettings'
import CloudSettings from './CloudSettings'
import type { CloudSync } from '../hooks/useCloudSync'
import type { Database } from '../types'
const tabs = ['Account','Appearance','Notifications','AI Assistant','Data & Backup','Privacy'] as const
export default function SettingsPanel({ sync, database, setTheme, close }: { sync: CloudSync; database: Database; setTheme: (theme: 'dark'|'light') => void; close: () => void }) {
  const [activeTab, setActiveTab] = useState<typeof tabs[number]>('Account')
  return <div className="settings-panel"><aside className="settings-tabs">{tabs.map(tab => <button key={tab} className={activeTab === tab ? 'active' : ''} onClick={() => setActiveTab(tab)}>{tab}</button>)}</aside><div className="settings-pane"><header><h2>{activeTab}</h2><button className="icon" onClick={close} aria-label="Close settings">×</button></header><div className="settings-body">{activeTab === 'Account' && <><AccountSettings sync={sync} hideTitle/><CloudSettings sync={sync}/></>}{activeTab === 'Appearance' && <section><h3>Appearance</h3><div className="settings-row"><label>Theme</label><select value={database.theme} onChange={e => setTheme(e.target.value as 'dark'|'light')}><option value="dark">Dark</option><option value="light">Light</option></select></div></section>}{activeTab === 'Notifications' && <section><h3>Notifications</h3><p>Browser notification preferences can be configured here.</p></section>}{activeTab === 'AI Assistant' && <section><h3>AI Assistant</h3><p>Ask Fieldwork uses Gemini to parse tasks and generate subtasks.</p></section>}{activeTab === 'Data & Backup' && <section><h3>Data & Backup</h3><p>Export and import workspace backups from the account menu.</p></section>}{activeTab === 'Privacy' && <section><h3>Privacy</h3><p>Your workspace remains stored locally and syncs securely through Supabase.</p></section>}</div></div></div>
}
