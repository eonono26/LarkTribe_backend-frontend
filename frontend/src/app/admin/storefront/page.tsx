'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Card, CardContent, CircularProgress, FormControlLabel, Stack, Switch, Typography } from '@mui/material';
import { adminApi, errorMessage } from '@/lib/admin-api';
import { Page } from '@/admin-ui/components/page-header';
import { useToast } from '@/admin-ui/components/feedback';

type Settings = { homepage_hero_enabled: boolean; updated_at?: string };

export default function StorefrontPage() {
  const toast = useToast();
  const [settings, setSettings] = useState<Settings>({ homepage_hero_enabled: true });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<'hero' | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setSettings(await adminApi.storefront.getSettings()); }
    catch (e) { setError(errorMessage(e, 'Could not load homepage display settings.')); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function toggle(key: "homepage_hero_enabled", value: boolean) {
    setSaving("hero");
    try {
      const next = await adminApi.storefront.updateSettings({ [key]: value });
      setSettings(next);
      toast.success(value ? "Homepage hero banners enabled." : "Homepage hero banners hidden.");
    } catch {
      toast.error("Could not update homepage settings.");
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
                {saving && <Typography variant="caption" color="text.secondary">Saving 'hero' visibility…</Typography>}
                {settings.updated_at && <Typography variant="caption" color="text.secondary">Last updated: {new Date(settings.updated_at).toLocaleString()}</Typography>}
              </Stack>
            </CardContent>
          </Card>
        )}
      </Stack>
    </Page>
  );
}
