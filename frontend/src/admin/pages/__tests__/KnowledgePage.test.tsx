import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { KnowledgePage } from '../KnowledgePage';
import { useNotify } from 'react-admin';

// Mock react-admin hooks
jest.mock('react-admin', () => ({
  useNotify: jest.fn(),
}));

// Mock fetch
global.fetch = jest.fn();

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
(global as any).localStorage = localStorageMock;

describe('KnowledgePage', () => {
  const mockNotify = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useNotify as jest.Mock).mockReturnValue(mockNotify);
    localStorageMock.getItem.mockReturnValue('mock-token');
  });

  it('renders the knowledge page title', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => [],
    });

    render(<KnowledgePage />);

    expect(screen.getByText('Knowledge Base')).toBeInTheDocument();
    expect(
      screen.getByText('Upload and manage documents to improve AI-generated drafts.')
    ).toBeInTheDocument();
  });

  it('displays upload area', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => [],
    });

    render(<KnowledgePage />);

    await waitFor(() => {
      expect(screen.getByText('Drop your file here or click to browse')).toBeInTheDocument();
    });
  });

  it('displays empty state when no documents', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => [],
    });

    render(<KnowledgePage />);

    await waitFor(() => {
      expect(screen.getByText('No documents yet')).toBeInTheDocument();
      expect(
        screen.getByText('Upload your first document to get started with AI-powered drafts.')
      ).toBeInTheDocument();
    });
  });

  it('displays documents when loaded', async () => {
    const mockDocuments = [
      {
        id: 1,
        tenant_id: 1,
        user_id: 1,
        name: 'test-document.pdf',
        type: 'pdf',
        category: 'Policy',
        status: 'completed',
        meta: { size: 1024000 },
        created_at: '2024-01-01T00:00:00Z',
      },
    ];

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => mockDocuments,
    });

    render(<KnowledgePage />);

    await waitFor(() => {
      expect(screen.getByText('test-document.pdf')).toBeInTheDocument();
      expect(screen.getByText('Policy')).toBeInTheDocument();
      expect(screen.getByText('Completed')).toBeInTheDocument();
    });
  });

  it('displays statistics for documents', async () => {
    const mockDocuments = [
      {
        id: 1,
        tenant_id: 1,
        user_id: 1,
        name: 'doc1.pdf',
        type: 'pdf',
        status: 'completed',
        meta: { size: 1024000 },
        created_at: '2024-01-01T00:00:00Z',
      },
      {
        id: 2,
        tenant_id: 1,
        user_id: 1,
        name: 'doc2.pdf',
        type: 'pdf',
        status: 'processing',
        meta: { size: 2048000 },
        created_at: '2024-01-02T00:00:00Z',
      },
      {
        id: 3,
        tenant_id: 1,
        user_id: 1,
        name: 'doc3.pdf',
        type: 'pdf',
        status: 'failed',
        meta: { size: 512000 },
        created_at: '2024-01-03T00:00:00Z',
      },
    ];

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => mockDocuments,
    });

    render(<KnowledgePage />);

    await waitFor(() => {
      expect(screen.getByText('Total Documents')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument(); // Total
      expect(screen.getByText('1')).toBeInTheDocument(); // Completed
      expect(screen.getByText('Completed')).toBeInTheDocument();
      expect(screen.getByText('Processing')).toBeInTheDocument();
      expect(screen.getByText('Failed')).toBeInTheDocument();
    });
  });

  it('handles search functionality', async () => {
    const mockDocuments = [
      {
        id: 1,
        tenant_id: 1,
        user_id: 1,
        name: 'important-document.pdf',
        type: 'pdf',
        status: 'completed',
        meta: { size: 1024000 },
        created_at: '2024-01-01T00:00:00Z',
      },
      {
        id: 2,
        tenant_id: 1,
        user_id: 1,
        name: 'other-file.docx',
        type: 'docx',
        status: 'completed',
        meta: { size: 2048000 },
        created_at: '2024-01-02T00:00:00Z',
      },
    ];

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => mockDocuments,
    });

    render(<KnowledgePage />);

    await waitFor(() => {
      expect(screen.getByText('important-document.pdf')).toBeInTheDocument();
      expect(screen.getByText('other-file.docx')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText('Search documents...');
    fireEvent.change(searchInput, { target: { value: 'important' } });

    await waitFor(() => {
      expect(screen.getByText('important-document.pdf')).toBeInTheDocument();
      expect(screen.queryByText('other-file.docx')).not.toBeInTheDocument();
    });
  });

  it('shows error notification on API failure', async () => {
    (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('API Error'));

    render(<KnowledgePage />);

    await waitFor(() => {
      expect(mockNotify).toHaveBeenCalledWith('Failed to load documents', { type: 'error' });
    });
  });

  it('includes auth token in requests', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => [],
    });

    render(<KnowledgePage />);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/v1/knowledge',
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer mock-token',
          }),
        })
      );
    });
  });
});
