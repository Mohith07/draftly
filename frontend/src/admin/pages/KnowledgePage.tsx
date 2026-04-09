import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Button,
  Stack,
  CircularProgress,
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  LinearProgress,
  TextField,
  Alert,
  Card,
  CardContent,
  CardActions,
  useMediaQuery,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useNotify } from 'react-admin';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import DeleteIcon from '@mui/icons-material/Delete';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import DescriptionIcon from '@mui/icons-material/Description';
import TableChartIcon from '@mui/icons-material/TableChart';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import { authFetch, getToken, refreshSession } from '../../utils/auth';

type DocumentStatus = 'pending' | 'processing' | 'completed' | 'failed';

type KnowledgeDocument = {
  id: number;
  tenant_id: number;
  user_id: number;
  name: string;
  type: string;
  category?: string;
  doc_type?: string;
  status: DocumentStatus;
  meta?: {
    size?: number;
    file_type?: string;
  };
  created_at: string;
  updated_at?: string;
};

type ProcessingStatus = {
  id: number;
  status: DocumentStatus;
  processing_details?: {
    total_chunks?: number;
    chunks_embedded?: number;
    processing_started_at?: string;
    processing_completed_at?: string;
  };
  error?: string;
};

const ALLOWED_FILE_TYPES = [
  '.pdf',
  '.docx',
  '.doc',
  '.txt',
  '.xlsx',
  '.xls',
  '.csv',
];

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

const POLL_INTERVAL = 5000; // 5 seconds

const DOC_TYPE_OPTIONS = [
  { value: 'faq', label: 'FAQ / Q&A' },
  { value: 'pricing', label: 'Pricing List' },
  { value: 'policy', label: 'Policy Document' },
  { value: 'product_catalog', label: 'Product Catalog' },
  { value: 'troubleshooting', label: 'Troubleshooting Guide' },
];

const fetchJson = async (url: string, options?: RequestInit) => {
  const res = await authFetch(url, options);

  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: 'Request failed' }));
    throw new Error(error.detail || error.message || 'Request failed');
  }

  return res.json();
};

const getFileIcon = (type?: string) => {
  if (!type) return <InsertDriveFileIcon />;
  const lowerType = type.toLowerCase();
  if (lowerType.includes('pdf')) return <PictureAsPdfIcon />;
  if (lowerType.includes('doc')) return <DescriptionIcon />;
  if (lowerType.includes('xls') || lowerType.includes('csv')) return <TableChartIcon />;
  return <InsertDriveFileIcon />;
};

const getStatusColor = (status: DocumentStatus): 'default' | 'primary' | 'success' | 'error' => {
  switch (status) {
    case 'pending':
      return 'default';
    case 'processing':
      return 'primary';
    case 'completed':
      return 'success';
    case 'failed':
      return 'error';
    default:
      return 'default';
  }
};

const getStatusIcon = (status: DocumentStatus) => {
  switch (status) {
    case 'pending':
      return <HourglassEmptyIcon fontSize="small" />;
    case 'processing':
      return <CircularProgress size={14} />;
    case 'completed':
      return <CheckCircleIcon fontSize="small" />;
    case 'failed':
      return <ErrorIcon fontSize="small" />;
    default:
      return null;
  }
};

const formatFileSize = (bytes?: number): string => {
  if (!bytes) return 'Unknown';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const formatDate = (dateStr: string): string => {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const KnowledgePage: React.FC = () => {
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [documentToDelete, setDocumentToDelete] = useState<KnowledgeDocument | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  // Upload dialog
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [docType, setDocType] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const notify = useNotify();
  const theme = useTheme();
  const isSmDown = useMediaQuery(theme.breakpoints.down('sm'));

  const loadDocuments = useCallback(async () => {
    try {
      setError(null);
      const data = await fetchJson('/api/v1/knowledge');
      setDocuments(data);
    } catch (e: any) {
      setError('Failed to load documents.');
      notify('Failed to load documents', { type: 'error' });
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  const pollDocumentStatus = useCallback(async (documentId: number) => {
    try {
      const status: ProcessingStatus = await fetchJson(
        `/api/v1/knowledge/documents/${documentId}/status`
      );

      setDocuments((prev) =>
        prev.map((doc) =>
          doc.id === documentId ? { ...doc, status: status.status } : doc
        )
      );

      return status.status;
    } catch (e: any) {
      console.error('Failed to poll status:', e);
      return null;
    }
  }, []);

  const startPolling = useCallback(() => {
    if (pollingTimerRef.current) {
      clearInterval(pollingTimerRef.current);
    }

    pollingTimerRef.current = setInterval(async () => {
      const activeDocuments = documents.filter(
        (doc) => doc.status === 'pending' || doc.status === 'processing'
      );

      if (activeDocuments.length === 0) {
        if (pollingTimerRef.current) {
          clearInterval(pollingTimerRef.current);
          pollingTimerRef.current = null;
        }
        return;
      }

      for (const doc of activeDocuments) {
        await pollDocumentStatus(doc.id);
      }
    }, POLL_INTERVAL);
  }, [documents, pollDocumentStatus]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    const hasActiveDocuments = documents.some(
      (doc) => doc.status === 'pending' || doc.status === 'processing'
    );

    if (hasActiveDocuments) {
      startPolling();
    }

    return () => {
      if (pollingTimerRef.current) {
        clearInterval(pollingTimerRef.current);
      }
    };
  }, [documents, startPolling]);

  const validateFile = (file: File): string | null => {
    const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!ALLOWED_FILE_TYPES.includes(fileExtension)) {
      return `File type not supported. Allowed types: ${ALLOWED_FILE_TYPES.join(', ')}`;
    }

    if (file.size > MAX_FILE_SIZE) {
      return `File size exceeds 50 MB limit. File size: ${formatFileSize(file.size)}`;
    }

    return null;
  };

  const uploadFile = async (file: File, category?: string) => {
    const validationError = validateFile(file);
    if (validationError) {
      notify(validationError, { type: 'error' });
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append('file', file);
    if (category) {
      formData.append('category', category);
    }
    if (docType) {
      formData.append('doc_type', docType);
    }

    try {
      const token = getToken() ?? await refreshSession();
      if (!token) {
        throw new Error('Your session expired. Please sign in again and retry the upload.');
      }
      const xhr = new XMLHttpRequest();

      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          const progress = Math.round((e.loaded / e.total) * 100);
          setUploadProgress(progress);
        }
      });

      const uploadPromise = new Promise<KnowledgeDocument>((resolve, reject) => {
        xhr.addEventListener('load', () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(JSON.parse(xhr.responseText));
          } else {
            const error = JSON.parse(xhr.responseText);
            reject(new Error(error.detail || 'Upload failed'));
          }
        });

        xhr.addEventListener('error', () => {
          reject(new Error('Network error during upload'));
        });

        xhr.open('POST', '/api/v1/knowledge/documents/upload');
        xhr.withCredentials = true;
        if (token) {
          xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        }
        xhr.send(formData);
      });

      await uploadPromise;
      notify('Document uploaded successfully', { type: 'success' });
      setUploadProgress(0);
      await loadDocuments();
    } catch (e: any) {
      notify(e.message || 'Failed to upload document', { type: 'error' });
      console.error(e);
    } finally {
      setUploading(false);
    }
  };

  const stageFile = (file: File) => {
    const validationError = validateFile(file);
    if (validationError) {
      notify(validationError, { type: 'error' });
      return;
    }
    setDocType('');
    setStagedFile(file);
  };

  const handleUploadConfirm = async () => {
    if (!stagedFile) return;
    const file = stagedFile;
    setStagedFile(null);
    await uploadFile(file, undefined);
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      stageFile(files[0]);
    }
    // Reset input so the same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      stageFile(e.dataTransfer.files[0]);
    }
  };

  const handleDeleteClick = (document: KnowledgeDocument) => {
    setDocumentToDelete(document);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!documentToDelete) return;

    try {
      await fetchJson(`/api/v1/knowledge/${documentToDelete.id}`, {
        method: 'DELETE',
      });
      setDocuments((prev) => prev.filter((doc) => doc.id !== documentToDelete.id));
      notify('Document deleted successfully', { type: 'success' });
    } catch (e: any) {
      notify('Failed to delete document', { type: 'error' });
      console.error(e);
    } finally {
      setDeleteDialogOpen(false);
      setDocumentToDelete(null);
    }
  };

  const filteredDocuments = documents.filter((doc) => {
    const matchesSearch = doc.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !categoryFilter || doc.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const categories = Array.from(
    new Set(documents.map((doc) => doc.category).filter(Boolean))
  ) as string[];

  const stats = {
    total: documents.length,
    completed: documents.filter((doc) => doc.status === 'completed').length,
    processing: documents.filter((doc) => doc.status === 'processing' || doc.status === 'pending')
      .length,
    failed: documents.filter((doc) => doc.status === 'failed').length,
  };

  return (
    <Box sx={{ p: { xs: 1.5, sm: 2.5 }, bgcolor: 'background.default', minHeight: '100%' }}>
      <Box mb={2}>
        <Typography variant="h5" fontWeight={700}>
          Knowledge Base
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Upload and manage documents to improve AI-generated drafts.
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Grid container spacing={2}>
        <Grid item xs={12}>
          <Paper
            variant="outlined"
            sx={{
              p: 3,
              mb: 2,
              border: dragActive ? '2px dashed' : '2px dashed',
              borderColor: dragActive ? 'primary.main' : 'divider',
              bgcolor: dragActive ? 'rgba(15,118,110,0.05)' : 'background.paper',
              transition: 'all 0.2s',
              cursor: uploading ? 'not-allowed' : 'pointer',
              '&:hover': {
                borderColor: uploading ? 'divider' : 'primary.main',
                bgcolor: uploading ? 'background.paper' : 'rgba(15,118,110,0.05)',
              },
            }}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => !uploading && fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={ALLOWED_FILE_TYPES.join(',')}
              style={{ display: 'none' }}
              onChange={handleFileSelect}
              disabled={uploading}
            />
            <Stack alignItems="center" spacing={2}>
              <UploadFileIcon sx={{ fontSize: 48, color: 'text.secondary' }} />
              {uploading ? (
                <>
                  <Typography variant="body2" color="text.secondary">
                    Uploading... {uploadProgress}%
                  </Typography>
                  <Box sx={{ width: '100%', maxWidth: 400 }}>
                    <LinearProgress variant="determinate" value={uploadProgress} />
                  </Box>
                </>
              ) : (
                <>
                  <Typography variant="body1" fontWeight={600}>
                    Drop your file here or click to browse
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Supported formats: PDF, DOCX, TXT, XLSX, CSV (max 50 MB)
                  </Typography>
                </>
              )}
            </Stack>
          </Paper>
        </Grid>

        {stats.total > 0 && (
          <Grid item xs={12}>
            <Grid container spacing={2}>
              <Grid item xs={6} sm={3}>
                <Card variant="outlined">
                  <CardContent sx={{ pb: 1.5 }}>
                    <Typography variant="caption" color="text.secondary">
                      Total Documents
                    </Typography>
                    <Typography variant="h5" fontWeight={700}>
                      {stats.total}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Card variant="outlined">
                  <CardContent sx={{ pb: 1.5 }}>
                    <Typography variant="caption" color="text.secondary">
                      Completed
                    </Typography>
                    <Typography variant="h5" fontWeight={700} color="success.main">
                      {stats.completed}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Card variant="outlined">
                  <CardContent sx={{ pb: 1.5 }}>
                    <Typography variant="caption" color="text.secondary">
                      Processing
                    </Typography>
                    <Typography variant="h5" fontWeight={700} color="primary.main">
                      {stats.processing}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Card variant="outlined">
                  <CardContent sx={{ pb: 1.5 }}>
                    <Typography variant="caption" color="text.secondary">
                      Failed
                    </Typography>
                    <Typography variant="h5" fontWeight={700} color="error.main">
                      {stats.failed}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          </Grid>
        )}

        <Grid item xs={12}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Stack direction="row" spacing={2} alignItems="center" mb={2}>
              <TextField
                size="small"
                placeholder="Search documents..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                InputProps={{
                  startAdornment: <SearchIcon sx={{ mr: 1, color: 'text.secondary' }} />,
                }}
                sx={{ flex: 1 }}
              />
              <Button
                variant="outlined"
                size="small"
                startIcon={<RefreshIcon />}
                onClick={() => loadDocuments()}
                disabled={loading}
              >
                Refresh
              </Button>
            </Stack>

            {categories.length > 0 && (
              <Stack direction="row" spacing={1} mb={2} flexWrap="wrap">
                <Chip
                  label="All"
                  size="small"
                  onClick={() => setCategoryFilter('')}
                  color={categoryFilter === '' ? 'primary' : 'default'}
                  variant={categoryFilter === '' ? 'filled' : 'outlined'}
                />
                {categories.map((cat) => (
                  <Chip
                    key={cat}
                    label={cat}
                    size="small"
                    onClick={() => setCategoryFilter(cat)}
                    color={categoryFilter === cat ? 'primary' : 'default'}
                    variant={categoryFilter === cat ? 'filled' : 'outlined'}
                  />
                ))}
              </Stack>
            )}

            {loading ? (
              <Box display="flex" justifyContent="center" p={4}>
                <CircularProgress size={32} />
              </Box>
            ) : filteredDocuments.length === 0 ? (
              <Box textAlign="center" py={6} px={2}>
                {documents.length === 0 ? (
                  <>
                    <Typography variant="h6" fontWeight={600}>
                      No documents yet
                    </Typography>
                    <Typography variant="body2" color="text.secondary" mt={1}>
                      Upload your first document to get started with AI-powered drafts.
                    </Typography>
                  </>
                ) : (
                  <>
                    <Typography variant="h6" fontWeight={600}>
                      No documents found
                    </Typography>
                    <Typography variant="body2" color="text.secondary" mt={1}>
                      Try adjusting your search or filter criteria.
                    </Typography>
                  </>
                )}
              </Box>
            ) : (
              <Grid container spacing={2}>
                {filteredDocuments.map((doc) => (
                  <Grid item xs={12} sm={6} md={4} key={doc.id}>
                    <Card variant="outlined" sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                      <CardContent sx={{ flex: 1 }}>
                        <Stack direction="row" spacing={1} alignItems="flex-start" mb={1.5}>
                          <Box sx={{ color: 'primary.main', mt: 0.5 }}>
                            {getFileIcon(doc.type)}
                          </Box>
                          <Box flex={1} minWidth={0}>
                            <Typography
                              variant="subtitle2"
                              fontWeight={600}
                              noWrap
                              title={doc.name}
                            >
                              {doc.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {(doc.type || 'FILE').toUpperCase()} • {formatFileSize(doc.meta?.size)}
                            </Typography>
                          </Box>
                        </Stack>

                        <Stack spacing={1}>
                          <Stack direction="row" alignItems="center" spacing={1}>
                            <Chip
                              icon={getStatusIcon(doc.status)}
                              label={doc.status.charAt(0).toUpperCase() + doc.status.slice(1)}
                              size="small"
                              color={getStatusColor(doc.status)}
                              sx={{ height: 22, fontSize: '0.625rem' }}
                            />
                            {doc.category && (
                              <Chip
                                label={doc.category}
                                size="small"
                                variant="outlined"
                                sx={{ height: 22, fontSize: '0.625rem' }}
                              />
                            )}
                            {doc.doc_type && (
                              <Chip
                                label={DOC_TYPE_OPTIONS.find(o => o.value === doc.doc_type)?.label || doc.doc_type}
                                size="small"
                                variant="outlined"
                                color="secondary"
                                sx={{ height: 22, fontSize: '0.625rem' }}
                              />
                            )}
                          </Stack>

                          <Typography variant="caption" color="text.secondary">
                            Uploaded {formatDate(doc.created_at)}
                          </Typography>
                        </Stack>
                      </CardContent>

                      <CardActions sx={{ pt: 0 }}>
                        <Button
                          size="small"
                          color="error"
                          startIcon={<DeleteIcon />}
                          onClick={() => handleDeleteClick(doc)}
                        >
                          Delete
                        </Button>
                      </CardActions>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            )}
          </Paper>
        </Grid>
      </Grid>

      {/* Delete dialog */}
      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete Document</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete "{documentToDelete?.name}"? This action cannot be
            undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleDeleteConfirm} color="error" variant="contained">
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      {/* Upload type dialog */}
      <Dialog open={!!stagedFile} onClose={() => setStagedFile(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Select Document Type</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            What kind of document is <strong>{stagedFile?.name}</strong>? This helps us chunk it correctly for better AI responses.
          </DialogContentText>
          <FormControl fullWidth size="small">
            <InputLabel id="upload-doc-type-label">Document Type</InputLabel>
            <Select
              labelId="upload-doc-type-label"
              value={docType}
              label="Document Type"
              onChange={(e) => setDocType(e.target.value)}
            >
              <MenuItem value=""><em>General / Unknown</em></MenuItem>
              {DOC_TYPE_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStagedFile(null)}>Cancel</Button>
          <Button onClick={handleUploadConfirm} variant="contained">Upload</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
