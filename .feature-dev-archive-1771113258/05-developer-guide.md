# Developer Guide - Knowledge Management Frontend

## Quick Start

### Accessing the Knowledge Page
Navigate to `/admin/knowledge` in your browser after logging in.

### Component Location
```
frontend/src/admin/pages/KnowledgePage.tsx
```

## Usage Examples

### 1. Uploading Documents

**Via Drag & Drop:**
1. Drag a supported file (PDF, DOCX, TXT, XLSX, CSV) over the upload area
2. Drop the file when the area highlights
3. Upload progress will be displayed
4. Document will appear in the list with "pending" status

**Via Click to Browse:**
1. Click anywhere in the upload area
2. Select a file from your computer
3. Upload progress will be displayed
4. Document will appear in the list

### 2. Monitoring Processing Status

Documents go through these states:
- **Pending** (yellow): Queued for processing
- **Processing** (blue): Being chunked and embedded
- **Completed** (green): Ready to use in RAG
- **Failed** (red): Error occurred during processing

The page automatically polls for status updates every 5 seconds for pending/processing documents.

### 3. Searching Documents

Use the search bar to filter documents by name:
```
Type in search bar → Results update instantly
```

### 4. Filtering by Category

Click category chips to filter:
- "All" chip shows all documents
- Individual category chips filter to that category
- Search and category filters work together

### 5. Deleting Documents

1. Click "Delete" button on a document card
2. Confirm deletion in the dialog
3. Document is removed from list

## API Reference

### Fetch Documents
```typescript
GET /api/v1/knowledge
Response: KnowledgeDocument[]
```

### Upload Document
```typescript
POST /api/v1/knowledge/documents/upload
Content-Type: multipart/form-data
Body: {
  file: File,
  category?: string
}
Response: KnowledgeDocument
```

### Check Processing Status
```typescript
GET /api/v1/knowledge/documents/{id}/status
Response: {
  id: number,
  status: 'pending' | 'processing' | 'completed' | 'failed',
  processing_details?: {
    total_chunks?: number,
    chunks_embedded?: number,
    processing_started_at?: string,
    processing_completed_at?: string
  },
  error?: string
}
```

### Delete Document
```typescript
DELETE /api/v1/knowledge/{id}
Response: { message: string }
```

## Customization Guide

### Adding New File Types

1. **Update ALLOWED_FILE_TYPES constant:**
```typescript
const ALLOWED_FILE_TYPES = [
  '.pdf',
  '.docx',
  '.doc',
  '.txt',
  '.xlsx',
  '.xls',
  '.csv',
  '.pptx', // Add new type
];
```

2. **Update backend validation to match**

3. **Add icon for new type in getFileIcon():**
```typescript
const getFileIcon = (type: string) => {
  const lowerType = type.toLowerCase();
  if (lowerType.includes('pdf')) return <PictureAsPdfIcon />;
  if (lowerType.includes('doc')) return <DescriptionIcon />;
  if (lowerType.includes('xls') || lowerType.includes('csv')) return <TableChartIcon />;
  if (lowerType.includes('ppt')) return <SlideshowIcon />; // New icon
  return <InsertDriveFileIcon />;
};
```

### Changing File Size Limit

Update MAX_FILE_SIZE constant:
```typescript
const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100 MB
```

Also update backend validation to match.

### Adjusting Polling Interval

Update POLL_INTERVAL constant:
```typescript
const POLL_INTERVAL = 3000; // 3 seconds (faster polling)
```

### Customizing Status Colors

Modify getStatusColor function:
```typescript
const getStatusColor = (status: DocumentStatus): 'default' | 'primary' | 'success' | 'error' => {
  switch (status) {
    case 'pending':
      return 'warning'; // Change to warning
    case 'processing':
      return 'info'; // Change to info
    // ... etc
  }
};
```

### Adding Document Preview

1. **Add preview state:**
```typescript
const [previewDocument, setPreviewDocument] = useState<KnowledgeDocument | null>(null);
const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
```

2. **Add preview button to card:**
```typescript
<CardActions sx={{ pt: 0 }}>
  <Button
    size="small"
    startIcon={<VisibilityIcon />}
    onClick={() => {
      setPreviewDocument(doc);
      setPreviewDialogOpen(true);
    }}
  >
    Preview
  </Button>
  <Button
    size="small"
    color="error"
    startIcon={<DeleteIcon />}
    onClick={() => handleDeleteClick(doc)}
  >
    Delete
  </Button>
</CardActions>
```

3. **Add preview dialog:**
```typescript
<Dialog
  open={previewDialogOpen}
  onClose={() => setPreviewDialogOpen(false)}
  maxWidth="md"
  fullWidth
>
  <DialogTitle>{previewDocument?.name}</DialogTitle>
  <DialogContent>
    {/* Add preview content here */}
    <iframe
      src={`/api/v1/knowledge/documents/${previewDocument?.id}/preview`}
      style={{ width: '100%', height: '600px', border: 'none' }}
    />
  </DialogContent>
</Dialog>
```

### Adding Bulk Upload

1. **Update file input to accept multiple files:**
```typescript
<input
  ref={fileInputRef}
  type="file"
  accept={ALLOWED_FILE_TYPES.join(',')}
  multiple // Add this
  style={{ display: 'none' }}
  onChange={handleFileSelect}
  disabled={uploading}
/>
```

2. **Update handleFileSelect to handle multiple files:**
```typescript
const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
  const files = event.target.files;
  if (files && files.length > 0) {
    Array.from(files).forEach(file => {
      uploadFile(file); // Upload each file
    });
  }
  if (fileInputRef.current) {
    fileInputRef.current.value = '';
  }
};
```

3. **Update handleDrop similarly:**
```typescript
const handleDrop = (e: React.DragEvent) => {
  e.preventDefault();
  e.stopPropagation();
  setDragActive(false);

  if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
    Array.from(e.dataTransfer.files).forEach(file => {
      uploadFile(file);
    });
  }
};
```

### Adding Category Management

1. **Add category dialog state:**
```typescript
const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
const [newCategory, setNewCategory] = useState('');
```

2. **Add category selection to upload:**
```typescript
const [selectedCategory, setSelectedCategory] = useState('');

// In upload area, add category selector
<Select
  value={selectedCategory}
  onChange={(e) => setSelectedCategory(e.target.value)}
  size="small"
>
  <MenuItem value="">No Category</MenuItem>
  {categories.map(cat => (
    <MenuItem key={cat} value={cat}>{cat}</MenuItem>
  ))}
  <MenuItem onClick={() => setCategoryDialogOpen(true)}>
    + Add New Category
  </MenuItem>
</Select>
```

3. **Pass category to uploadFile:**
```typescript
uploadFile(file, selectedCategory);
```

## Performance Optimization

### 1. Debounce Search Input

Install lodash.debounce:
```bash
npm install lodash.debounce
npm install --save-dev @types/lodash.debounce
```

Update search handling:
```typescript
import debounce from 'lodash.debounce';

const debouncedSearch = useCallback(
  debounce((query: string) => {
    setSearchQuery(query);
  }, 300),
  []
);

// In TextField onChange
onChange={(e) => debouncedSearch(e.target.value)}
```

### 2. Lazy Load Document Cards

Use react-window for virtualization:
```bash
npm install react-window
npm install --save-dev @types/react-window
```

Replace Grid with FixedSizeGrid:
```typescript
import { FixedSizeGrid } from 'react-window';

<FixedSizeGrid
  columnCount={3}
  columnWidth={300}
  height={600}
  rowCount={Math.ceil(filteredDocuments.length / 3)}
  rowHeight={200}
  width={900}
>
  {({ columnIndex, rowIndex, style }) => {
    const index = rowIndex * 3 + columnIndex;
    const doc = filteredDocuments[index];
    return doc ? (
      <div style={style}>
        {/* Document card */}
      </div>
    ) : null;
  }}
</FixedSizeGrid>
```

### 3. Memoize Filtered Documents

```typescript
const filteredDocuments = useMemo(() => {
  return documents.filter((doc) => {
    const matchesSearch = doc.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !categoryFilter || doc.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });
}, [documents, searchQuery, categoryFilter]);
```

### 4. Cancel Polling on Unmount

Already implemented with useRef and cleanup:
```typescript
useEffect(() => {
  // ... polling logic
  return () => {
    if (pollingTimerRef.current) {
      clearInterval(pollingTimerRef.current);
    }
  };
}, [documents, startPolling]);
```

## Testing

### Run Tests
```bash
cd frontend
npm test -- KnowledgePage.test.tsx
```

### Test Coverage
```bash
npm test -- --coverage KnowledgePage.test.tsx
```

### Manual Testing Checklist

**Upload Tests:**
- [ ] Upload PDF file
- [ ] Upload DOCX file
- [ ] Upload TXT file
- [ ] Upload XLSX file
- [ ] Upload CSV file
- [ ] Try uploading unsupported file type (should show error)
- [ ] Try uploading file > 50 MB (should show error)
- [ ] Drag and drop file
- [ ] Click to browse and select file
- [ ] Upload multiple files sequentially

**Display Tests:**
- [ ] Documents appear in grid
- [ ] Correct file icons display
- [ ] File sizes are formatted correctly
- [ ] Dates are formatted correctly
- [ ] Status badges show correct colors
- [ ] Category badges display when present

**Status Tests:**
- [ ] Upload a document and watch status change from pending → processing → completed
- [ ] Verify status polling happens every 5 seconds
- [ ] Verify polling stops when all documents are completed/failed

**Search/Filter Tests:**
- [ ] Search by document name
- [ ] Filter by category
- [ ] Combine search and category filter
- [ ] Click "All" to clear category filter

**Delete Tests:**
- [ ] Click delete on a document
- [ ] Confirmation dialog appears
- [ ] Cancel deletion
- [ ] Confirm deletion
- [ ] Document is removed from list

**Responsive Tests:**
- [ ] View on mobile (< 600px width)
- [ ] View on tablet (600-900px width)
- [ ] View on desktop (> 900px width)
- [ ] All features work on touch devices

**Error Tests:**
- [ ] Disconnect network and try to load documents
- [ ] Try uploading with no network
- [ ] Handle 401 authentication error
- [ ] Handle 500 server error

## Troubleshooting

### Documents Not Loading

**Check:**
1. Are you logged in? (token in localStorage)
2. Is backend running? (check `/api/v1/knowledge`)
3. Are there any CORS errors? (check browser console)
4. Is the token valid? (check expiration)

**Solution:**
```typescript
// Add debug logging
const loadDocuments = useCallback(async () => {
  try {
    console.log('Loading documents...');
    const data = await fetchJson('/api/v1/knowledge');
    console.log('Documents loaded:', data);
    setDocuments(data);
  } catch (e: any) {
    console.error('Failed to load documents:', e);
    // ... error handling
  }
}, [notify]);
```

### Status Not Updating

**Check:**
1. Is polling timer running? (check pollingTimerRef.current)
2. Are there documents with pending/processing status?
3. Is the status endpoint working? (test in browser/Postman)

**Solution:**
```typescript
// Add debug logging
const pollDocumentStatus = useCallback(async (documentId: number) => {
  try {
    console.log('Polling status for document:', documentId);
    const status: ProcessingStatus = await fetchJson(
      `/api/v1/knowledge/documents/${documentId}/status`
    );
    console.log('Status response:', status);
    // ... update state
  } catch (e: any) {
    console.error('Failed to poll status:', e);
  }
}, []);
```

### Upload Progress Not Showing

**Check:**
1. Is XMLHttpRequest being used? (not regular fetch)
2. Is progress event listener attached?
3. Is server sending progress events?

**Solution:**
The current implementation uses XMLHttpRequest which properly tracks upload progress. If progress is not showing, check:
```typescript
xhr.upload.addEventListener('progress', (e) => {
  console.log('Progress event:', e.loaded, '/', e.total);
  if (e.lengthComputable) {
    const progress = Math.round((e.loaded / e.total) * 100);
    console.log('Progress:', progress);
    setUploadProgress(progress);
  }
});
```

### Delete Not Working

**Check:**
1. Is the DELETE endpoint accessible?
2. Does the user have permission to delete?
3. Is the document ID correct?

**Solution:**
```typescript
const handleDeleteConfirm = async () => {
  if (!documentToDelete) return;

  console.log('Deleting document:', documentToDelete.id);
  try {
    const response = await fetchJson(`/api/v1/knowledge/${documentToDelete.id}`, {
      method: 'DELETE',
    });
    console.log('Delete response:', response);
    // ... update state
  } catch (e: any) {
    console.error('Delete failed:', e);
    // ... error handling
  }
};
```

## Best Practices

### 1. Always Clean Up Resources
```typescript
useEffect(() => {
  // Setup
  const timer = setInterval(() => {
    // ... polling logic
  }, POLL_INTERVAL);

  // Cleanup
  return () => {
    clearInterval(timer);
  };
}, [dependencies]);
```

### 2. Use useCallback for Event Handlers
```typescript
const handleDelete = useCallback(async (id: number) => {
  // ... delete logic
}, [/* dependencies */]);
```

### 3. Validate User Input
```typescript
const validateFile = (file: File): string | null => {
  // Always validate before processing
  if (!file) return 'No file provided';
  if (file.size > MAX_FILE_SIZE) return 'File too large';
  return null;
};
```

### 4. Provide User Feedback
```typescript
// Always notify user of success/error
try {
  // ... operation
  notify('Operation successful', { type: 'success' });
} catch (e) {
  notify('Operation failed', { type: 'error' });
}
```

### 5. Handle Loading States
```typescript
const [loading, setLoading] = useState(true);

// Always show loading indicators
{loading ? (
  <CircularProgress />
) : (
  // ... content
)}
```

## Contributing

### Adding New Features

1. Create a feature branch: `git checkout -b feature/knowledge-page-enhancement`
2. Make changes to `/frontend/src/admin/pages/KnowledgePage.tsx`
3. Add tests in `__tests__/KnowledgePage.test.tsx`
4. Run tests: `npm test`
5. Build project: `npm run build`
6. Create pull request

### Code Review Checklist

- [ ] TypeScript types are correct
- [ ] Error handling is comprehensive
- [ ] Loading states are shown
- [ ] User feedback is provided
- [ ] Responsive design is maintained
- [ ] Accessibility is considered
- [ ] Tests are added/updated
- [ ] Build passes without errors
- [ ] No console errors/warnings

## Resources

- [Material-UI Documentation](https://mui.com/material-ui/)
- [React Documentation](https://react.dev/)
- [TypeScript Documentation](https://www.typescriptlang.org/docs/)
- [React Admin Documentation](https://marmelab.com/react-admin/)
- [Vite Documentation](https://vitejs.dev/)
