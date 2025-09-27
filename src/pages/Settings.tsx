import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { useSettings } from '@/state/settings';
import { useAppStore } from '@/lib/store';

export default function Settings() {
  const { apiBaseUrl, setApiBaseUrl } = useSettings();
  const [value, setValue] = useState(apiBaseUrl);

  // Named API keys UI
  const { apiKeys, setApiKey, removeApiKey } = useAppStore(s => ({
    apiKeys: s.apiKeys,
    setApiKey: s.setApiKey,
    removeApiKey: s.removeApiKey
  }));
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyValue, setNewKeyValue] = useState('');
  const [masked, setMasked] = useState<Record<string, boolean>>({});

  useEffect(() => setValue(apiBaseUrl), [apiBaseUrl]);

  const handleAddKey = () => {
    const name = newKeyName.trim();
    if (!name || !newKeyValue.trim()) return;
    if (apiKeys && Object.prototype.hasOwnProperty.call(apiKeys, name)) {
      // show toast duplicate
      import('@/components/ui/use-toast').then(m => m.toast({
        title: 'Duplicate key name',
        description: `Key \\"${name}\\" already exists. Choose a different name.`,
      }));
      return;
    }
    setApiKey(name, newKeyValue);
    import('@/components/ui/use-toast').then(m => m.toast({ title: 'Key added', description: `${name} saved.` }));
    setNewKeyName('');
    setNewKeyValue('');
  };

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <h1 className="text-xl font-semibold">Settings</h1>

      {/* API Base URL */}
      <Card className="p-4 space-y-3">
        <div className="space-y-2">
          <Label htmlFor="api-base">API Base URL</Label>
          <Input
            id="api-base"
            placeholder="/api or https://your-backend.com/api"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <div className="text-xs text-muted-foreground">Changes apply immediately across the app.</div>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setApiBaseUrl(value)}>Save</Button>
          <Button variant="secondary" onClick={() => setValue('/api')}>Reset</Button>
        </div>
      </Card>

      {/* Named API Keys */}
      <Card className="p-4 space-y-3">
        <div>
          <h2 className="text-sm font-semibold mb-2">Named API Keys</h2>
          <div className="text-xs text-muted-foreground mb-3">Add keys and reference them in blocks using templates like {'{{key.MY_NAME}}'}.</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <Input placeholder="Name (e.g., OPENAI)" value={newKeyName} onChange={(e) => setNewKeyName(e.target.value)} />
            <Input placeholder="Secret value" value={newKeyValue} onChange={(e) => setNewKeyValue(e.target.value)} />
            <Button onClick={handleAddKey}>Add</Button>
          </div>
        </div>
        <div className="space-y-2">
          {Object.keys(apiKeys || {}).length === 0 && (
            <div className="text-xs text-muted-foreground">No keys added yet.</div>
          )}
          {Object.entries(apiKeys || {}).map(([name, val]) => (
            <div key={name} className="flex items-center gap-2">
              <div className="flex-1 text-sm"><span className="font-medium">{name}</span></div>
              <Input readOnly value={masked[name] ? (val?.replace(/.(?=.{4})/g, '•') || '') : (val || '')} className="max-w-xs" />
              <Button variant="secondary" onClick={() => setMasked(prev => ({ ...prev, [name]: !prev[name] }))}>{masked[name] ? 'Unmask' : 'Mask'}</Button>
              <Button variant="secondary" onClick={() => navigator.clipboard.writeText(val || '')}>Copy</Button>
              <Button variant="destructive" onClick={() => removeApiKey(name)}>Remove</Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}