'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Autocomplete, Box, Button, Card, CardContent, CardMedia, Chip,
  CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  Divider, FormControlLabel, Grid, IconButton, MenuItem, Stack, Switch,
  TextField, Typography,
} from '@mui/material';
import { adminApi, errorMessage } from '@/lib/admin-api';
import { Page } from '@/admin-ui/components/page-header';
import { Iconify } from '@/admin-ui/components/iconify';
import { useToast } from '@/admin-ui/components/feedback';

type ProductOption = { id: number; name: string; sku?: string; price?: string | number };
type RunwayLook = {
  id: number; collection: number; title: string; image_url: string; alt_text: string;
  sort_order: number; product_ids: number[]; pin_positions?: { product_id: number; x: number; y: number }[];
};
type Collection = {
  id: number; category: string; title: string; slug: string; subtitle: string;
  description: string; cover_image_url: string; sort_order: number; is_published: boolean;
  publish_at: string | null; unpublish_at: string | null; look_count: number;
};
const CATEGORIES = [
  { value: 'baby_boy', label: 'Baby Boy' }, { value: 'baby_girl', label: 'Baby Girl' },
  { value: 'kids_boys', label: 'Kids Boys' }, { value: 'kids_girls', label: 'Kids Girls' },
  { value: 'women', label: 'Women' }, { value: 'men', label: 'Men' },
];
const localDate = (value?: string | null) => {
  if (!value) return '';
  const d = new Date(value); const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const isoDate = (value: string) => value ? new Date(value).toISOString() : '';

export default function RunwayAdminPage() {
  const toast = useToast();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [looks, setLooks] = useState<RunwayLook[]>([]);
  const [selected, setSelected] = useState<Collection | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [collectionDialog, setCollectionDialog] = useState(false);
  const [lookDialog, setLookDialog] = useState(false);
  const [editingLook, setEditingLook] = useState<RunwayLook | null>(null);
  const [collectionForm, setCollectionForm] = useState({
    category: 'baby_boy', title: '', slug: '', subtitle: '', description: '',
    sort_order: '0', is_published: false, publish_at: '', unpublish_at: '',
  });
  const [cover, setCover] = useState<File | null>(null);
  const [lookForm, setLookForm] = useState({ title: '', alt_text: '', sort_order: '0' });
  const [lookImage, setLookImage] = useState<File | null>(null);
  const [lookProducts, setLookProducts] = useState<ProductOption[]>([]);
  const [pinPositions, setPinPositions] = useState<Record<number, { x: string; y: string }>>({});

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [c, p] = await Promise.all([
        adminApi.runway.collections.list({ page_size: 200 }),
        adminApi.products.list({ page_size: 200 }),
      ]);
      const rows = Array.isArray(c) ? c : c.results || [];
      const productRows = Array.isArray(p) ? p : p.results || [];
      setCollections(rows as Collection[]);
      setProducts(productRows as ProductOption[]);
      setSelected((current) => current ? ((rows as Collection[]).find((x) => x.id === current.id) || null) : null);
    } catch (e) { setError(errorMessage(e)); }
    finally { setLoading(false); }
  }, []);

  const loadLooks = useCallback(async (collectionId: number) => {
    try {
      const response = await adminApi.runway.looks.list({ collection: collectionId, page_size: 200 });
      setLooks((Array.isArray(response) ? response : response.results || []) as RunwayLook[]);
    } catch (e) { toast.error(errorMessage(e)); }
  }, [toast]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (selected) void loadLooks(selected.id); else setLooks([]); }, [selected, loadLooks]);

  const openNewCollection = (category = 'baby_boy') => {
    setSelected(null); setCover(null);
    setCollectionForm({ category, title: '', slug: '', subtitle: '', description: '', sort_order: String(collections.length), is_published: false, publish_at: '', unpublish_at: '' });
    setCollectionDialog(true);
  };
  const openEditCollection = (item: Collection) => {
    setSelected(item); setCover(null);
    setCollectionForm({
      category: item.category, title: item.title, slug: item.slug, subtitle: item.subtitle || '',
      description: item.description || '', sort_order: String(item.sort_order), is_published: item.is_published,
      publish_at: localDate(item.publish_at), unpublish_at: localDate(item.unpublish_at),
    });
    setCollectionDialog(true);
  };
  const saveCollection = async () => {
    if (!collectionForm.title.trim()) { toast.error('Enter a collection title.'); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(collectionForm).forEach(([key, value]) => {
        if (key === 'publish_at' || key === 'unpublish_at') { fd.append(key, value ? isoDate(String(value)) : ''); }
        else fd.append(key, String(value));
      });
      if (cover) fd.append('cover_image', cover);
      const saved = collectionDialog && selected
        ? await adminApi.runway.collections.update(selected.id, fd)
        : await adminApi.runway.collections.create(fd);
      toast.success('Runway collection saved.');
      setCollectionDialog(false); await load();
      if (saved?.id) setSelected(saved as Collection);
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setSaving(false); }
  };
  const deleteCollection = async (item: Collection) => {
    if (!window.confirm(`Delete “${item.title}” and all its runway looks?`)) return;
    try { await adminApi.runway.collections.remove(item.id); if (selected?.id === item.id) setSelected(null); toast.success('Collection deleted.'); await load(); }
    catch (e) { toast.error(errorMessage(e)); }
  };
  const openNewLook = () => {
    setEditingLook(null); setLookImage(null); setLookProducts([]); setPinPositions({});
    setLookForm({ title: '', alt_text: '', sort_order: String(looks.length) }); setLookDialog(true);
  };
  const openEditLook = (look: RunwayLook) => {
    setEditingLook(look); setLookImage(null);
    setLookProducts(products.filter((p) => look.product_ids?.includes(p.id)));
    setPinPositions(Object.fromEntries((look.pin_positions || []).map((pin) => [pin.product_id, { x: String(pin.x), y: String(pin.y) }])));
    setLookForm({ title: look.title || '', alt_text: look.alt_text || '', sort_order: String(look.sort_order) });
    setLookDialog(true);
  };
  const saveLook = async () => {
    if (!selected) return;
    if (!editingLook && !lookImage) { toast.error('Upload the runway model image.'); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('collection', String(selected.id));
      fd.append('title', lookForm.title);
      fd.append('alt_text', lookForm.alt_text);
      const parsedOrder = Number.parseInt(lookForm.sort_order, 10);
      fd.append('sort_order', String(Number.isFinite(parsedOrder) && parsedOrder >= 0 ? parsedOrder : 0));
      const selectedProducts = lookProducts.map((product) => ({
        product,
        id: Number(product.id),
      })).filter((entry) => Number.isSafeInteger(entry.id) && entry.id > 0);
      if (selectedProducts.length !== lookProducts.length) {
        toast.error('One of the selected catalogue products has an invalid ID. Remove it and select it again.');
        setSaving(false);
        return;
      }
      fd.append('product_ids', JSON.stringify(selectedProducts.map(({ id }) => id)));
      fd.append('pin_positions', JSON.stringify(selectedProducts.map(({ product, id }, index) => {
        const x = Number(pinPositions[id]?.x ?? 50);
        const y = Number(pinPositions[id]?.y ?? (28 + index * 25));
        return { product_id: id, x: Number.isFinite(x) ? Math.min(100, Math.max(0, x)) : 50, y: Number.isFinite(y) ? Math.min(100, Math.max(0, y)) : Math.min(100, 28 + index * 25) };
      })));
      if (lookImage) fd.append('image', lookImage);
      if (editingLook) await adminApi.runway.looks.update(editingLook.id, fd);
      else await adminApi.runway.looks.create(fd);
      toast.success('Runway look saved.'); setLookDialog(false); await loadLooks(selected.id); await load();
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setSaving(false); }
  };
  const deleteLook = async (look: RunwayLook) => {
    if (!window.confirm('Delete this runway look?')) return;
    try { await adminApi.runway.looks.remove(look.id); toast.success('Look deleted.'); if (selected) await loadLooks(selected.id); await load(); }
    catch (e) { toast.error(errorMessage(e)); }
  };
  const byCategory = useMemo(() => CATEGORIES.map((category) => ({
    ...category, items: collections.filter((item) => item.category === category.value),
  })), [collections]);

  return (
    <Page title="Runway collections" subtitle="Upload and publish shoppable runway experiences for Baby Boy, Baby Girl, Kids Boys, Kids Girls, Women and Men.">
      <Stack spacing={3}>
        {error && <Alert severity="error">{error}</Alert>}
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="body2" color="text.secondary">Published collections appear automatically on the customer runway.</Typography>
          <Button variant="contained" color="inherit" startIcon={<Iconify icon="mingcute:add-line" />} onClick={() => openNewCollection()}>New collection</Button>
        </Stack>
        {loading ? <Box sx={{ py: 8, textAlign: 'center' }}><CircularProgress /></Box> : (
          <Grid container spacing={2.5}>
            {byCategory.map((group) => (
              <Grid key={group.value} size={{ xs: 12, md: 6 }}>
                <Card variant="outlined">
                  <CardContent>
                    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
                      <Typography variant="h6">{group.label}</Typography>
                      <Button size="small" onClick={() => openNewCollection(group.value)}>Add collection</Button>
                    </Stack>
                    {group.items.length === 0 ? <Typography color="text.secondary" variant="body2">No collections yet.</Typography> : (
                      <Stack spacing={1.5}>
                        {group.items.map((item) => (
                          <Box key={item.id} onClick={() => { setSelected(item); }} sx={{ display: 'flex', gap: 1.5, alignItems: 'center', p: 1, borderRadius: 1, cursor: 'pointer', bgcolor: selected?.id === item.id ? 'action.selected' : 'transparent', '&:hover': { bgcolor: 'action.hover' } }}>
                            {item.cover_image_url ? <Box component="img" src={item.cover_image_url} sx={{ width: 64, height: 76, objectFit: 'cover', borderRadius: 1 }} /> : <Box sx={{ width: 64, height: 76, bgcolor: 'action.hover', display: 'grid', placeItems: 'center', borderRadius: 1 }}><Iconify icon="solar:widget-5-bold-duotone" /></Box>}
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                              <Typography variant="subtitle2" noWrap>{item.title}</Typography>
                              <Typography variant="caption" color="text.secondary">{item.look_count || 0} looks · Order {item.sort_order}</Typography>
                              <Box sx={{ mt: .5 }}><Chip size="small" color={item.is_published ? 'success' : 'default'} label={item.is_published ? 'Published' : 'Draft'} /></Box>
                            </Box>
                            <IconButton size="small" onClick={(e) => { e.stopPropagation(); openEditCollection(item); }}><Iconify icon="solar:pen-bold" /></IconButton>
                            <IconButton size="small" color="error" onClick={(e) => { e.stopPropagation(); void deleteCollection(item); }}><Iconify icon="solar:trash-bin-trash-bold" /></IconButton>
                          </Box>
                        ))}
                      </Stack>
                    )}
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}
        {selected && (
          <Card variant="outlined">
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                <Box><Typography variant="h6">{selected.title}</Typography><Typography variant="caption" color="text.secondary">{selected.category.toUpperCase()} · {looks.length} looks</Typography></Box>
                <Stack direction="row" spacing={1}><Button size="small" disabled={!selected.is_published} onClick={()=>window.open("/runway?category="+selected.category+"&collection="+selected.slug,"_blank","noopener,noreferrer")}>Preview customer view</Button><Button variant="contained" color="inherit" startIcon={<Iconify icon="mingcute:add-line" />} onClick={openNewLook}>Add runway look</Button></Stack>
              </Stack>
              <Divider sx={{ mb: 2 }} />
              {looks.length === 0 ? <Typography color="text.secondary" variant="body2">Add the first model image to this collection.</Typography> : (
                <Grid container spacing={2}>
                  {looks.map((look, index) => (
                    <Grid key={look.id} size={{ xs: 6, sm: 4, md: 3 }}>
                      <Card variant="outlined">
                        <CardMedia component="img" image={look.image_url} alt={look.alt_text || look.title || `Look ${index + 1}`} sx={{ aspectRatio: '3 / 4', objectFit: 'cover' }} />
                        <CardContent sx={{ p: 1.5 }}>
                          <Typography variant="subtitle2">{look.title || `Look ${String(index + 1).padStart(2, '0')}`}</Typography>
                          <Typography variant="caption" color="text.secondary">{look.product_ids?.length || 0} linked products · Order {look.sort_order}</Typography>
                          <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                            <Button size="small" onClick={() => openEditLook(look)}>Edit</Button>
                            <Button size="small" color="error" onClick={() => void deleteLook(look)}>Delete</Button>
                          </Stack>
                        </CardContent>
                      </Card>
                    </Grid>
                  ))}
                </Grid>
              )}
            </CardContent>
          </Card>
        )}
      </Stack>

      <Dialog open={collectionDialog} onClose={() => setCollectionDialog(false)} fullWidth maxWidth="sm">
        <DialogTitle>{selected && collectionForm.title === selected.title ? 'Edit runway collection' : 'New runway collection'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField select label="Category" value={collectionForm.category} onChange={(e) => setCollectionForm((f) => ({ ...f, category: e.target.value }))}>{CATEGORIES.map((c) => <MenuItem key={c.value} value={c.value}>{c.label}</MenuItem>)}</TextField>
            <TextField label="Collection title" required value={collectionForm.title} onChange={(e) => setCollectionForm((f) => ({ ...f, title: e.target.value }))} />
            <TextField label="URL slug" value={collectionForm.slug} onChange={(e) => setCollectionForm((f) => ({ ...f, slug: e.target.value }))} helperText="Leave blank only if the backend generates it." />
            <TextField label="Short subtitle" value={collectionForm.subtitle} onChange={(e) => setCollectionForm((f) => ({ ...f, subtitle: e.target.value }))} />
            <TextField label="Description" multiline minRows={2} value={collectionForm.description} onChange={(e) => setCollectionForm((f) => ({ ...f, description: e.target.value }))} />
            <Button component="label" variant="outlined" startIcon={<Iconify icon="mingcute:add-line" />}> {cover ? cover.name : 'Upload cover image'} <input hidden type="file" accept="image/*" onChange={(e) => setCover(e.target.files?.[0] || null)} /></Button>
            {selected?.cover_image_url && !cover && <Box component="img" src={selected.cover_image_url} sx={{ width: 100, height: 120, objectFit: 'cover' }} />}
            <TextField type="number" label="Display order" value={collectionForm.sort_order} onChange={(e) => setCollectionForm((f) => ({ ...f, sort_order: e.target.value }))} />
            <FormControlLabel control={<Switch checked={collectionForm.is_published} onChange={(e) => setCollectionForm((f) => ({ ...f, is_published: e.target.checked }))} />} label="Published on customer website" />
            <TextField type="datetime-local" label="Publish at" value={collectionForm.publish_at} onChange={(e) => setCollectionForm((f) => ({ ...f, publish_at: e.target.value }))} slotProps={{ inputLabel: { shrink: true } }} />
            <TextField type="datetime-local" label="Unpublish at" value={collectionForm.unpublish_at} onChange={(e) => setCollectionForm((f) => ({ ...f, unpublish_at: e.target.value }))} slotProps={{ inputLabel: { shrink: true } }} />
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setCollectionDialog(false)} color="inherit">Cancel</Button><Button onClick={() => void saveCollection()} variant="contained" color="inherit" disabled={saving}>{saving ? 'Saving…' : 'Save collection'}</Button></DialogActions>
      </Dialog>

      <Dialog open={lookDialog} onClose={() => setLookDialog(false)} fullWidth maxWidth="md">
        <DialogTitle>{editingLook ? 'Edit runway look' : 'Add runway look'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField label="Look title" value={lookForm.title} onChange={(e) => setLookForm((f) => ({ ...f, title: e.target.value }))} placeholder="Look 01" />
            <TextField label="Image alt text" value={lookForm.alt_text} onChange={(e) => setLookForm((f) => ({ ...f, alt_text: e.target.value }))} />
            <Button component="label" variant="outlined" startIcon={<Iconify icon="mingcute:add-line" />}>{lookImage ? lookImage.name : editingLook ? 'Replace model image' : 'Upload model image'}<input hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const file = e.target.files?.[0] || null; if (!file) return; if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { toast.error("Use a JPG, PNG or WebP runway image."); e.target.value = ""; return; } if (file.size > 15 * 1024 * 1024) { toast.error("Runway images must be 15 MB or smaller."); e.target.value = ""; return; } setLookImage(file); }} /></Button>
            {editingLook?.image_url && !lookImage && <Box component="img" src={editingLook.image_url} sx={{ width: 130, height: 170, objectFit: 'cover', borderRadius: 1 }} />}
            <TextField type="number" label="Display order" value={lookForm.sort_order} onChange={(e) => setLookForm((f) => ({ ...f, sort_order: e.target.value }))} />
            <Autocomplete multiple options={products} value={lookProducts} onChange={(_, value) => setLookProducts(value)} getOptionLabel={(p) => p.name + (p.sku ? " · " + p.sku : "")} isOptionEqualToValue={(a, b) => a.id === b.id} renderInput={(params) => <TextField {...params} label="Link catalogue products" placeholder="Search products" helperText="These products appear beside this runway look and power Shop the Look." />} />
            {lookProducts.map((product, index) => <Stack key={product.id} direction="row" spacing={1} alignItems="center">
              <Typography variant="body2" sx={{ flex: 1 }}>{product.name}</Typography>
              <TextField size="small" type="number" label="Pin X %" value={pinPositions[product.id]?.x ?? "50"} onChange={(e) => setPinPositions((current) => ({ ...current, [product.id]: { x: e.target.value, y: current[product.id]?.y ?? "50" } }))} sx={{ width: 105 }} />
              <TextField size="small" type="number" label="Pin Y %" value={pinPositions[product.id]?.y ?? String(28 + index * 25)} onChange={(e) => setPinPositions((current) => ({ ...current, [product.id]: { x: current[product.id]?.x ?? "50", y: e.target.value } }))} sx={{ width: 105 }} />
            </Stack>)}
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setLookDialog(false)} color="inherit">Cancel</Button><Button onClick={() => void saveLook()} variant="contained" color="inherit" disabled={saving}>{saving ? 'Saving…' : 'Save look'}</Button></DialogActions>
      </Dialog>
    </Page>
  );
}
