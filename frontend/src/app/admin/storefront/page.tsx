'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Card, CardContent, CircularProgress, Divider, FormControlLabel, Stack, Switch, Typography } from '@mui/material';
import { adminApi, errorMessage } from '@/lib/admin-api';
import { Page } from '@/admin-ui/components/page-header';
import { useToast } from '@/admin-ui/components/feedback';

type Settings = { homepage_hero_enabled: boolean; homepage_3d_enabled: boolean; updated_at?: string };

export default function StorefrontPage() {
  const toast = useToast();
  const [settings, setSettings] = useState<Settings>({ homepage_hero_enabled: true, homepage_3d_enabled: false });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<'hero' | '3d' | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setSettings(await adminApi.storefront.getSettings()); }
    catch (e) { setError(errorMessage(e, 'Could not load homepage display settings.')); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function toggle(key: 'homepage_hero_enabled' | 'homepage_3d_enabled', value: boolean) {
    const kind = key === 'homepage_hero_enabled' ? 'hero' : '3d';
    const previous = settings;
    setSettings((current) => ({ ...current, [key]: value }));
    setSaving(kind); setError('');
    try {
      const updated = await adminApi.storefront.updateSettings({ [key]: value });
      setSettings(updated);
      toast.success(kind === 'hero' ? (value ? 'Homepage hero banners enabled.' : 'Homepage hero banners hidden.') : (value ? '3D experiences enabled.' : '3D experiences disabled.'));
    } catch (e) {
      setSettings(previous);
      setError(errorMessage(e, 'Could not save homepage settings.'));
    } finally { setSaving(null); }
  }

  return (
    <Page title="Homepage display" crumbs={[{ label: 'Catalog' }, { label: 'Homepage display' }]}>
      <Stack spacing={3} sx={{ maxWidth: 900 }}>
        <Alert severity="info">These switches control what customers see on the live LarkTribe homepage. Your existing website header is not affected.</Alert>
        {error && <Alert severity="error">{error}</Alert>}
        {loading ? <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}><CircularProgress /></Box> : (
          <Card>
            <CardContent>
              <Stack spacing={3}>
                <Box>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" gap={2}>
                    <Box>
                      <Typography variant="h6">Homepage hero banners</Typography>
                      <Typography variant="body2" color="text.secondary">Show or hide only the hero banner area at the top of the homepage. This does not hide, disable, or change the Runway page, its collections, or its looks.</Typography>
                    </Box>
                    <FormControlLabel sx={{ ml: 1, mr: 0 }} label={settings.homepage_hero_enabled ? 'Visible' : 'Hidden'} control={<Switch checked={settings.homepage_hero_enabled} disabled={saving !== null} onChange={(e) => void toggle('homepage_hero_enabled', e.target.checked)} />} />
                  </Stack>
                </Box>
                <Divider />
                <Box>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" gap={2}>
                    <Box>
                      <Typography variant="h6">3D product experiences</Typography>
                      <Typography variant="body2" color="text.secondary">Control all customer-facing 3D and AR product views, including the homepage Kids&apos; Ring and 3D views on product pages. Turn this off to show standard product photography only. Uploaded 3D assets are retained and are not deleted.</Typography>
                    </Box>
                    <FormControlLabel sx={{ ml: 1, mr: 0 }} label={settings.homepage_3d_enabled ? 'Enabled' : 'Disabled'} control={<Switch checked={settings.homepage_3d_enabled} disabled={saving !== null} onChange={(e) => void toggle('homepage_3d_enabled', e.target.checked)} />} />
                  </Stack>
                </Box>
                {saving && <Typography variant="caption" color="text.secondary">Saving {saving === 'hero' ? 'hero' : '3D'} visibility…</Typography>}
                {settings.updated_at && <Typography variant="caption" color="text.secondary">Last updated: {new Date(settings.updated_at).toLocaleString()}</Typography>}
              </Stack>
            </CardContent>
          </Card>
        )}
      </Stack>
    </Page>
  );
}
