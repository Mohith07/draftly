import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  TextField,
  Typography,
  CircularProgress,
  Alert,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import AddIcon from '@mui/icons-material/Add';
import { useNotify } from 'react-admin';

interface RuleCondition {
  type: 'confidence_gte' | 'phone_number_match' | 'keyword_match';
  value: string;
}

interface AutoSendRule {
  id: number;
  name: string;
  is_active: boolean;
  conditions: RuleCondition[];
  priority: number;
  created_at: string;
  updated_at: string;
}

const fetchJson = async (url: string) => {
  const token = localStorage.getItem('token');
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Request failed' }));
    throw new Error(err.detail || 'Request failed');
  }
  return res.json();
};

const apiRequest = async (url: string, method: string, body?: unknown) => {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Request failed' }));
    throw new Error(err.detail || err.message || 'Request failed');
  }
  if (method === 'DELETE') return null;
  return res.json();
};

const CONDITION_LABELS: Record<string, string> = {
  confidence_gte: 'Confidence is at least',
  phone_number_match: 'Phone number matches',
  keyword_match: 'Message contains keyword',
};

const EMPTY_CONDITION: RuleCondition = { type: 'confidence_gte', value: 'high' };

export const AutoSendSettings: React.FC = () => {
  const [enabled, setEnabled] = useState(false);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [rules, setRules] = useState<AutoSendRule[]>([]);
  const [loadingRules, setLoadingRules] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AutoSendRule | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  // Form state
  const [formName, setFormName] = useState('');
  const [formActive, setFormActive] = useState(true);
  const [formPriority, setFormPriority] = useState(0);
  const [formConditions, setFormConditions] = useState<RuleCondition[]>([{ ...EMPTY_CONDITION }]);

  const notify = useNotify();

  const loadSettings = useCallback(async () => {
    try {
      const data = await fetchJson('/api/v1/auto-send/settings');
      setEnabled(data.enabled);
    } catch {
      notify('Failed to load auto-send settings', { type: 'error' });
    } finally {
      setLoadingSettings(false);
    }
  }, [notify]);

  const loadRules = useCallback(async () => {
    try {
      const data = await fetchJson('/api/v1/auto-send/rules');
      setRules(data);
    } catch {
      notify('Failed to load auto-send rules', { type: 'error' });
    } finally {
      setLoadingRules(false);
    }
  }, [notify]);

  useEffect(() => {
    loadSettings();
    loadRules();
  }, [loadSettings, loadRules]);

  const handleToggle = async () => {
    const newValue = !enabled;
    setEnabled(newValue);
    try {
      await apiRequest('/api/v1/auto-send/settings', 'PUT', { enabled: newValue });
      notify(newValue ? 'Auto-send enabled' : 'Auto-send disabled', { type: 'success' });
    } catch {
      setEnabled(!newValue);
      notify('Failed to update auto-send toggle', { type: 'error' });
    }
  };

  const openCreateDialog = () => {
    setEditingRule(null);
    setFormName('');
    setFormActive(true);
    setFormPriority(0);
    setFormConditions([{ ...EMPTY_CONDITION }]);
    setDialogOpen(true);
  };

  const openEditDialog = (rule: AutoSendRule) => {
    setEditingRule(rule);
    setFormName(rule.name);
    setFormActive(rule.is_active);
    setFormPriority(rule.priority);
    setFormConditions(rule.conditions.map((c) => ({ ...c })));
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formName.trim()) {
      notify('Rule name is required', { type: 'warning' });
      return;
    }
    if (formConditions.length === 0) {
      notify('At least one condition is required', { type: 'warning' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: formName.trim(),
        is_active: formActive,
        conditions: formConditions,
        priority: formPriority,
      };
      if (editingRule) {
        await apiRequest(`/api/v1/auto-send/rules/${editingRule.id}`, 'PATCH', payload);
        notify('Rule updated', { type: 'success' });
      } else {
        await apiRequest('/api/v1/auto-send/rules', 'POST', payload);
        notify('Rule created', { type: 'success' });
      }
      setDialogOpen(false);
      loadRules();
    } catch (e: any) {
      notify(e.message || 'Failed to save rule', { type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ruleId: number) => {
    try {
      await apiRequest(`/api/v1/auto-send/rules/${ruleId}`, 'DELETE');
      notify('Rule deleted', { type: 'success' });
      setDeleteConfirmId(null);
      loadRules();
    } catch (e: any) {
      notify(e.message || 'Failed to delete rule', { type: 'error' });
    }
  };

  const addCondition = () => {
    if (formConditions.length >= 10) return;
    setFormConditions([...formConditions, { ...EMPTY_CONDITION }]);
  };

  const removeCondition = (index: number) => {
    setFormConditions(formConditions.filter((_, i) => i !== index));
  };

  const updateCondition = (index: number, field: 'type' | 'value', val: string) => {
    const updated = [...formConditions];
    if (field === 'type') {
      const newType = val as RuleCondition['type'];
      updated[index] = {
        type: newType,
        value: newType === 'confidence_gte' ? 'high' : '',
      };
    } else {
      updated[index] = { ...updated[index], value: val };
    }
    setFormConditions(updated);
  };

  const conditionChipLabel = (c: RuleCondition) => {
    if (c.type === 'confidence_gte') return `Confidence >= ${c.value}`;
    if (c.type === 'phone_number_match') return `Phone: ${c.value}`;
    if (c.type === 'keyword_match') return `Keyword: "${c.value}"`;
    return c.type;
  };

  if (loadingSettings) {
    return (
      <Paper variant="outlined" sx={{ p: 3, maxWidth: 720 }}>
        <Box display="flex" justifyContent="center" py={4}><CircularProgress size={24} /></Box>
      </Paper>
    );
  }

  return (
    <>
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, maxWidth: 720 }}>
        <Stack spacing={2}>
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Box>
              <Typography variant="subtitle1" fontWeight={600}>Auto-send</Typography>
              <Typography variant="body2" color="text.secondary">
                Automatically send drafts that match your rules — no manual approval needed.
              </Typography>
            </Box>
            <Switch checked={enabled} onChange={handleToggle} />
          </Stack>

          {enabled && (
            <>
              {loadingRules ? (
                <Box display="flex" justifyContent="center" py={2}><CircularProgress size={20} /></Box>
              ) : rules.length === 0 ? (
                <Alert severity="info" variant="outlined" sx={{ '& .MuiAlert-message': { fontSize: '0.8125rem' } }}>
                  No rules yet. Create a rule to start auto-sending drafts.
                </Alert>
              ) : (
                <Stack spacing={1}>
                  {rules.map((rule) => (
                    <Paper
                      key={rule.id}
                      variant="outlined"
                      sx={{ p: 1.5, opacity: rule.is_active ? 1 : 0.5 }}
                    >
                      <Stack direction="row" alignItems="center" justifyContent="space-between">
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Typography variant="body2" fontWeight={600} noWrap>
                              {rule.name}
                            </Typography>
                            <Chip
                              size="small"
                              label={`P${rule.priority}`}
                              variant="outlined"
                              sx={{ height: 20, fontSize: '0.625rem' }}
                            />
                            {!rule.is_active && (
                              <Chip
                                size="small"
                                label="Inactive"
                                color="default"
                                sx={{ height: 20, fontSize: '0.625rem' }}
                              />
                            )}
                          </Stack>
                          <Stack direction="row" spacing={0.5} mt={0.5} flexWrap="wrap" useFlexGap>
                            {rule.conditions.map((c, i) => (
                              <Chip
                                key={i}
                                size="small"
                                label={conditionChipLabel(c)}
                                variant="outlined"
                                color="primary"
                                sx={{ height: 22, fontSize: '0.625rem' }}
                              />
                            ))}
                          </Stack>
                        </Box>
                        <Stack direction="row" spacing={0.5}>
                          <IconButton size="small" onClick={() => openEditDialog(rule)}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                          <IconButton size="small" onClick={() => setDeleteConfirmId(rule.id)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Stack>
                      </Stack>
                    </Paper>
                  ))}
                </Stack>
              )}

              <Button
                variant="outlined"
                size="small"
                startIcon={<AddIcon />}
                onClick={openCreateDialog}
                sx={{ alignSelf: 'flex-start' }}
              >
                Add rule
              </Button>
            </>
          )}

          {!enabled && (
            <Typography variant="caption" color="text.secondary">
              Enable auto-send to create and manage rules.
            </Typography>
          )}
        </Stack>
      </Paper>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingRule ? 'Edit rule' : 'Create rule'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Rule name"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              size="small"
              fullWidth
              placeholder="e.g. High confidence auto-reply"
            />

            <Stack direction="row" spacing={2}>
              <TextField
                label="Priority"
                type="number"
                value={formPriority}
                onChange={(e) => setFormPriority(parseInt(e.target.value) || 0)}
                size="small"
                sx={{ width: 120 }}
                helperText="Lower = first"
              />
              <Stack direction="row" alignItems="center" spacing={1}>
                <Typography variant="body2">Active</Typography>
                <Switch checked={formActive} onChange={(e) => setFormActive(e.target.checked)} size="small" />
              </Stack>
            </Stack>

            <Box>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>Conditions (all must match)</Typography>
              <Stack spacing={1.5}>
                {formConditions.map((condition, idx) => (
                  <Stack key={idx} direction="row" spacing={1} alignItems="flex-start">
                    <FormControl size="small" sx={{ minWidth: 200 }}>
                      <InputLabel>Type</InputLabel>
                      <Select
                        value={condition.type}
                        label="Type"
                        onChange={(e) => updateCondition(idx, 'type', e.target.value)}
                      >
                        <MenuItem value="confidence_gte">{CONDITION_LABELS.confidence_gte}</MenuItem>
                        <MenuItem value="phone_number_match">{CONDITION_LABELS.phone_number_match}</MenuItem>
                        <MenuItem value="keyword_match">{CONDITION_LABELS.keyword_match}</MenuItem>
                      </Select>
                    </FormControl>

                    {condition.type === 'confidence_gte' ? (
                      <FormControl size="small" sx={{ minWidth: 120 }}>
                        <InputLabel>Level</InputLabel>
                        <Select
                          value={condition.value}
                          label="Level"
                          onChange={(e) => updateCondition(idx, 'value', e.target.value)}
                        >
                          <MenuItem value="low">Low</MenuItem>
                          <MenuItem value="medium">Medium</MenuItem>
                          <MenuItem value="high">High</MenuItem>
                        </Select>
                      </FormControl>
                    ) : (
                      <TextField
                        size="small"
                        value={condition.value}
                        onChange={(e) => updateCondition(idx, 'value', e.target.value)}
                        placeholder={
                          condition.type === 'phone_number_match'
                            ? '+15551234567'
                            : 'e.g. order status'
                        }
                        sx={{ flex: 1 }}
                      />
                    )}

                    {formConditions.length > 1 && (
                      <IconButton size="small" onClick={() => removeCondition(idx)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    )}
                  </Stack>
                ))}
              </Stack>
              {formConditions.length < 10 && (
                <Button size="small" startIcon={<AddIcon />} onClick={addCondition} sx={{ mt: 1 }}>
                  Add condition
                </Button>
              )}
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={saving || !formName.trim() || formConditions.length === 0}
          >
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmId !== null} onClose={() => setDeleteConfirmId(null)}>
        <DialogTitle>Delete rule?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            This rule will be permanently deleted. This cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmId(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => deleteConfirmId !== null && handleDelete(deleteConfirmId)}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
